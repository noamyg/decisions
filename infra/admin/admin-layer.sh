#!/usr/bin/env bash
# The one-time AWS setup of a Lens installation (D-032, D-041). Run it from an admin session in the
# installation's account, never from a pipeline. Safe to re-run. It reads infra/.env and:
#   1. creates the GitHub OIDC provider (one per account);
#   2. creates or updates the permissions boundary and the scoped CloudFormation execution policy
#      (never AdministratorAccess);
#   3. creates the GitHub deploy role: this repo's main only, 1 hour, may only assume this
#      installation's own CDK roles;
#   4. bootstraps CDK with the installation's qualifier, the execution policy and the boundary;
#   5. requests the certificate for LENS_DOMAIN in us-east-1 (CloudFront requires that region) and
#      prints the DNS record that validates it.
#
#   aws login --profile <profile>
#   bash infra/admin/admin-layer.sh
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
INFRA="$(cd "$DIR/.." && pwd)"

# Settings: infra/.env, with the environment winning (as in bin/lens.ts).
if [ -f "$INFRA/.env" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^[[:space:]]*([A-Z0-9_]+)[[:space:]]*=[[:space:]]*(.*)$ ]] || continue
    key="${BASH_REMATCH[1]}"; value="${BASH_REMATCH[2]}"
    [ -z "${!key+x}" ] && export "$key=$value"
  done < "$INFRA/.env"
fi
for key in LENS_ACCOUNT LENS_REGION LENS_NAME LENS_QUALIFIER LENS_PERMISSIONS_BOUNDARY LENS_GITHUB_SUBJECT LENS_DOMAIN; do
  if [ -z "${!key:-}" ]; then echo "Missing $key in infra/.env (see infra/.env.example)" >&2; exit 1; fi
done
ACCOUNT="$LENS_ACCOUNT"; REGION="$LENS_REGION"; NAME="$LENS_NAME"; QUALIFIER="$LENS_QUALIFIER"
BOUNDARY="$LENS_PERMISSIONS_BOUNDARY"; TAG="${LENS_TAG:-lens}"
PROFILE_ARGS=(); [ -n "${LENS_AWS_PROFILE:-}" ] && PROFILE_ARGS=(--profile "$LENS_AWS_PROFILE")
aws() { command aws "${PROFILE_ARGS[@]}" --region "$REGION" "$@"; }

actual="$(aws sts get-caller-identity --query Account --output text)"
if [ "$actual" != "$ACCOUNT" ]; then
  echo "Refusing: this session is account $actual, not LENS_ACCOUNT ($ACCOUNT)." >&2
  exit 1
fi

# The policy templates, filled in for this installation.
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
for f in boundary cfn-exec github-trust github-deploy; do
  sed -e "s|{{ACCOUNT}}|$ACCOUNT|g" -e "s|{{NAME}}|$NAME|g" -e "s|{{BOUNDARY}}|$BOUNDARY|g" \
      -e "s|{{QUALIFIER}}|$QUALIFIER|g" -e "s|{{GITHUB_SUBJECT}}|$LENS_GITHUB_SUBJECT|g" \
      "$DIR/$f.json" > "$WORK/$f.json"
done
# The Windows AWS CLI reads file:// paths natively, so convert Git Bash paths.
command -v cygpath >/dev/null && WORK="$(cygpath -m "$WORK")"

TAGS="Key=app,Value=$TAG"
policy_arn() { echo "arn:aws:iam::$ACCOUNT:policy/$1"; }

ensure_policy() { # name file
  local arn; arn="$(policy_arn "$1")"
  if aws iam get-policy --policy-arn "$arn" >/dev/null 2>&1; then
    # IAM keeps at most 5 versions: drop the oldest non-default one first.
    if [ "$(aws iam list-policy-versions --policy-arn "$arn" --query 'length(Versions)')" -ge 5 ]; then
      local old
      old="$(aws iam list-policy-versions --policy-arn "$arn" \
        --query 'Versions[?IsDefaultVersion==`false`].VersionId' --output text | awk '{print $NF}')"
      aws iam delete-policy-version --policy-arn "$arn" --version-id "$old"
    fi
    aws iam create-policy-version --policy-arn "$arn" --policy-document "file://$2" --set-as-default >/dev/null
    echo "updated policy $1"
  else
    aws iam create-policy --policy-name "$1" --policy-document "file://$2" --tags "$TAGS" >/dev/null
    echo "created policy $1"
  fi
}

# 1. GitHub OIDC provider.
OIDC_ARN="arn:aws:iam::$ACCOUNT:oidc-provider/token.actions.githubusercontent.com"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" >/dev/null 2>&1; then
  echo "OIDC provider exists"
else
  aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com \
    --client-id-list sts.amazonaws.com --tags "$TAGS" >/dev/null
  echo "created OIDC provider"
fi

# 2. Boundary and execution policy.
ensure_policy "$BOUNDARY" "$WORK/boundary.json"
ensure_policy "$NAME-cfn-exec" "$WORK/cfn-exec.json"

# 3. GitHub deploy role.
ROLE="$NAME-github-deploy"
if aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$ROLE" --policy-document "file://$WORK/github-trust.json"
  echo "updated role $ROLE trust"
else
  aws iam create-role --role-name "$ROLE" --max-session-duration 3600 \
    --assume-role-policy-document "file://$WORK/github-trust.json" \
    --permissions-boundary "$(policy_arn "$BOUNDARY")" --tags "$TAGS" >/dev/null
  echo "created role $ROLE"
fi
aws iam put-role-policy --role-name "$ROLE" --policy-name assume-own-cdk-roles \
  --policy-document "file://$WORK/github-deploy.json"

# 4. CDK bootstrap: this installation's qualifier, the scoped execution policy, the boundary on every role.
# Run from admin/, which has no cdk.json: from infra/ the CLI would load the Lens app, which needs
# LENS_CERTIFICATE_ARN, and the certificate only exists after step 5.
(cd "$DIR" && npx --no-install cdk bootstrap "aws://$ACCOUNT/$REGION" \
  "${PROFILE_ARGS[@]}" \
  --qualifier "$QUALIFIER" \
  --toolkit-stack-name "$NAME-cdk-toolkit" \
  --cloudformation-execution-policies "$(policy_arn "$NAME-cfn-exec")" \
  --custom-permissions-boundary "$BOUNDARY" \
  --termination-protection \
  --tags "app=$TAG")

# 5. The certificate, in us-east-1.
acm() { command aws "${PROFILE_ARGS[@]}" --region us-east-1 acm "$@"; }
CERT="$(acm list-certificates --query "CertificateSummaryList[?DomainName=='$LENS_DOMAIN'].CertificateArn | [0]" --output text)"
if [ "$CERT" = "None" ] || [ -z "$CERT" ]; then
  CERT="$(acm request-certificate --domain-name "$LENS_DOMAIN" --validation-method DNS \
    --tags "Key=app,Value=$TAG" --query CertificateArn --output text)"
  echo "requested certificate for $LENS_DOMAIN"
  sleep 10 # ACM fills in the validation record a few seconds after the request
fi
STATUS="$(acm describe-certificate --certificate-arn "$CERT" --query Certificate.Status --output text)"
echo
echo "Deploy role:  arn:aws:iam::$ACCOUNT:role/$ROLE"
echo "Certificate:  $CERT ($STATUS)  -> LENS_CERTIFICATE_ARN in infra/.env"
if [ "$STATUS" != "ISSUED" ]; then
  echo "Add this CNAME record at your DNS provider; ACM issues the certificate once it sees it:"
  acm describe-certificate --certificate-arn "$CERT" \
    --query 'Certificate.DomainValidationOptions[0].ResourceRecord.[Name,Value]' --output text |
    awk '{print "  name:  " $1 "\n  value: " $2}'
fi

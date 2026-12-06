/** A GitHub owner or repository name. "." and ".." are refused so a name can never act as a path segment (D-021). */
export const NAME = /^(?!\.+$)[A-Za-z0-9._-]{1,100}$/;
/** A decision id, e.g. D-021. */
export const ID = /^D-\d{2,}$/;

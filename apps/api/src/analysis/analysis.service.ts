import { Injectable, NotFoundException } from '@nestjs/common';
import type { Decision } from '../decisions/decision.model.js';
import { DecisionsService } from '../decisions/decisions.service.js';
import type { Analysis, Conflicts } from './analysis.model.js';
import { callClaudeForSummary, claudeConfigured, describeLlmError, llmLog } from './claude-client.js';
import { checkHeuristically, findConflictsHeuristically } from './heuristic-analyzer.js';
import { checkWithLlm, findConflictsWithLlm } from './llm-analyzer.js';
import { AI_ENGINE, summarize } from './summarizer.js';

@Injectable()
export class AnalysisService {
  constructor(private readonly decisions: DecisionsService) {}

  private async find(full: string, id: string): Promise<{ d: Decision; all: Decision[] }> {
    const scan = await this.decisions.scan(full);
    if (scan.state !== 'ok') throw new NotFoundException('No decision log in this repository');
    const d = scan.decisions.find((x) => x.id === id);
    if (!d) throw new NotFoundException(`${id} not found`);
    return { d, all: scan.decisions };
  }

  /** "Analyze decision": what it does and the best-practice checks, in parallel (D-029). No conflicts. */
  async analyze(full: string, id: string): Promise<Analysis> {
    const { d, all } = await this.find(full, id);
    const base = checkHeuristically(d, all);
    const [checks, summary] = await Promise.all([
      checkWithLlm(d, base),
      claudeConfigured()
        ? summarize(d, callClaudeForSummary, (e) => llmLog.warn(`Claude summary failed (${describeLlmError(e)}); showing the built-in summary`))
        : null,
    ]);
    const analysis = checks ?? base;
    return summary ? { ...analysis, gist: summary, gistBy: AI_ENGINE } : analysis;
  }

  /** "Find conflicts": a separate request, made only when asked for (D-029). */
  async conflicts(full: string, id: string): Promise<Conflicts> {
    const { d, all } = await this.find(full, id);
    const ai = await findConflictsWithLlm(d, all);
    return { decisionId: d.id, engine: ai ? AI_ENGINE : 'heuristic', conflicts: ai ?? findConflictsHeuristically(d, all), generatedAt: new Date().toISOString() };
  }
}

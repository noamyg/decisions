import { Injectable, NotFoundException } from '@nestjs/common';
import { DecisionsService } from '../decisions/decisions.service.js';
import type { Analysis } from './analysis.model.js';
import { callClaudeForSummary, claudeConfigured, describeLlmError, llmLog } from './claude-client.js';
import { analyzeHeuristically } from './heuristic-analyzer.js';
import { analyzeWithLlm } from './llm-analyzer.js';
import { SUMMARY_LABEL, summarize } from './summarizer.js';

@Injectable()
export class AnalysisService {
  constructor(private readonly decisions: DecisionsService) {}

  async analyze(full: string, id: string): Promise<Analysis> {
    const scan = await this.decisions.scan(full);
    if (scan.state !== 'ok') throw new NotFoundException('No decision log in this repository');
    const d = scan.decisions.find((x) => x.id === id);
    if (!d) throw new NotFoundException(`${id} not found`);
    const base = analyzeHeuristically(d, scan.decisions);
    const [llm, summary] = await Promise.all([
      analyzeWithLlm(d, scan.decisions, base),
      claudeConfigured()
        ? summarize(d, callClaudeForSummary, (e) => llmLog.warn(`Claude summary failed (${describeLlmError(e)}); showing the built-in summary`))
        : null,
    ]);
    const analysis = llm ?? base;
    return summary ? { ...analysis, gist: summary, gistBy: SUMMARY_LABEL } : analysis;
  }
}

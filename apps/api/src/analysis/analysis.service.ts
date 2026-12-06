import { Injectable, NotFoundException } from '@nestjs/common';
import { DecisionsService } from '../decisions/decisions.service.js';
import type { Analysis } from './analysis.model.js';
import { analyzeHeuristically } from './heuristic-analyzer.js';
import { analyzeWithLlm } from './llm-analyzer.js';

@Injectable()
export class AnalysisService {
  constructor(private readonly decisions: DecisionsService) {}

  async analyze(repo: string, id: string): Promise<Analysis> {
    const scan = await this.decisions.scan(repo);
    if (scan.state !== 'ok') throw new NotFoundException('No decision log in this repository');
    const d = scan.decisions.find((x) => x.id === id);
    if (!d) throw new NotFoundException(`${id} not found`);
    const base = analyzeHeuristically(d, scan.decisions);
    return (await analyzeWithLlm(d, scan.decisions, base)) ?? base;
  }
}

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function safeFrameworkVersion(value) {
  return String(value || '0.0.0');
}

export class ObservabilityStore {
  constructor(options = {}) {
    this.root = path.resolve(options.root || path.join(process.cwd(), '.sdlc', 'observability'));
    this.now = options.now || (() => new Date());
    fs.mkdirSync(this.root, { recursive: true });
  }

  traceId() {
    return crypto.randomBytes(16).toString('hex');
  }

  spanId() {
    return crypto.randomBytes(8).toString('hex');
  }

  append(fileName, record) {
    fs.appendFileSync(path.join(this.root, fileName), `${JSON.stringify(record)}\n`);
  }

  startSpan(input) {
    const span = {
      traceId: input.traceId,
      spanId: input.spanId || this.spanId(),
      parentSpanId: input.parentSpanId || null,
      kind: input.kind || 'internal',
      name: input.name,
      workflowId: input.workflowId || null,
      taskId: input.taskId || null,
      agentId: input.agentId || null,
      frameworkVersion: safeFrameworkVersion(input.frameworkVersion),
      startedAt: this.now().toISOString(),
    };
    this.append('spans.jsonl', { event: 'span.start', timestamp: span.startedAt, ...span });
    return span;
  }

  endSpan(span, input = {}) {
    const endedAt = this.now();
    const durationMs = Math.max(0, endedAt.getTime() - new Date(span.startedAt).getTime());
    const record = {
      event: 'span.end',
      timestamp: endedAt.toISOString(),
      ...span,
      status: input.status || 'completed',
      durationMs,
      ...input.attributes,
    };
    this.append('spans.jsonl', record);
    this.append('metrics.jsonl', {
      event: 'execution',
      timestamp: record.timestamp,
      traceId: span.traceId,
      spanId: span.spanId,
      workflowId: span.workflowId,
      taskId: span.taskId,
      agentId: span.agentId,
      frameworkVersion: span.frameworkVersion,
      status: record.status,
      durationMs,
      retries: finiteNumber(input.retries),
      inputTokens: finiteNumber(input.inputTokens),
      outputTokens: finiteNumber(input.outputTokens),
      totalTokens: finiteNumber(input.inputTokens) + finiteNumber(input.outputTokens),
      model: input.model || null,
      toolCalls: finiteNumber(input.toolCalls),
      costUsd: finiteNumber(input.costUsd),
      outputQuality: input.outputQuality === undefined ? null : finiteNumber(input.outputQuality),
      accuracy: input.accuracy === undefined ? null : finiteNumber(input.accuracy),
      reliability: input.reliability === undefined ? null : finiteNumber(input.reliability),
      taskCompletion: input.taskCompletion === undefined ? null : finiteNumber(input.taskCompletion),
    });
    return record;
  }

  log(input) {
    const record = {
      timestamp: this.now().toISOString(),
      level: input.level || 'info',
      event: input.event,
      traceId: input.traceId || null,
      spanId: input.spanId || null,
      workflowId: input.workflowId || null,
      taskId: input.taskId || null,
      agentId: input.agentId || null,
      frameworkVersion: safeFrameworkVersion(input.frameworkVersion),
      message: input.message || input.event,
      attributes: input.attributes && typeof input.attributes === 'object' ? input.attributes : {},
    };
    this.append('logs.jsonl', record);
    return record;
  }

  readJsonl(fileName) {
    const file = path.join(this.root, fileName);
    if (!fs.existsSync(file)) return [];
    return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((line) => {
      try { return JSON.parse(line); }
      catch { return null; }
    }).filter(Boolean);
  }

  report(options = {}) {
    const metrics = this.readJsonl('metrics.jsonl')
      .filter((metric) => !options.workflowId || metric.workflowId === options.workflowId)
      .filter((metric) => !options.frameworkVersion || metric.frameworkVersion === options.frameworkVersion);
    const completed = metrics.filter((metric) => metric.status === 'completed');
    const failed = metrics.filter((metric) => metric.status === 'failed');
    const cancelled = metrics.filter((metric) => metric.status === 'cancelled');
    const blocked = metrics.filter((metric) => metric.status === 'blocked');
    const average = (values) => values.length
      ? values.reduce((total, value) => total + value, 0) / values.length
      : 0;
    const evaluateValues = (key) => metrics.map((metric) => metric[key]).filter((value) => value !== null);
    const workflows = new Map();
    for (const metric of metrics) {
      const id = metric.workflowId || 'default';
      const current = workflows.get(id) || {
        workflowId: id,
        frameworkVersion: metric.frameworkVersion,
        taskCount: 0,
        completedTasks: 0,
        failedTasks: 0,
        durationMs: 0,
        totalTokens: 0,
        toolCalls: 0,
        retries: 0,
        costUsd: 0,
      };
      current.taskCount += 1;
      if (metric.status === 'completed') current.completedTasks += 1;
      if (metric.status !== 'completed') current.failedTasks += 1;
      current.durationMs += metric.durationMs;
      current.totalTokens += metric.totalTokens;
      current.toolCalls += metric.toolCalls;
      current.retries += metric.retries;
      current.costUsd += metric.costUsd;
      workflows.set(id, current);
    }
    const byWorkflow = [...workflows.values()].map((workflow) => ({
      ...workflow,
      taskCompletionRate: workflow.taskCount ? workflow.completedTasks / workflow.taskCount : 0,
    }));
    const versions = new Map();
    for (const metric of metrics) {
      const version = metric.frameworkVersion || '0.0.0';
      if (!versions.has(version)) {
        versions.set(version, {
          frameworkVersion: version,
          executions: 0,
          completed: 0,
          failed: 0,
          durationMs: 0,
          totalTokens: 0,
          toolCalls: 0,
          retries: 0,
          costUsd: 0,
          quality: [],
        });
      }
      const item = versions.get(version);
      item.executions += 1;
      if (metric.status === 'completed') item.completed += 1;
      if (metric.status === 'failed') item.failed += 1;
      item.durationMs += metric.durationMs;
      item.totalTokens += metric.totalTokens;
      item.toolCalls += metric.toolCalls;
      item.retries += metric.retries;
      item.costUsd += metric.costUsd;
      if (metric.outputQuality !== null) item.quality.push(metric.outputQuality);
    }
    const byFrameworkVersion = [...versions.values()].map((item) => ({
      frameworkVersion: item.frameworkVersion,
      executions: item.executions,
      completionRate: item.executions ? item.completed / item.executions : 0,
      reliability: item.executions ? item.completed / item.executions : 0,
      failureCount: item.failed,
      averageDurationMs: item.executions ? item.durationMs / item.executions : 0,
      totalTokens: item.totalTokens,
      toolCalls: item.toolCalls,
      retries: item.retries,
      costUsd: item.costUsd,
      averageOutputQuality: average(item.quality),
    }));

    return {
      generatedAt: this.now().toISOString(),
      totals: {
        executions: metrics.length,
        completed: completed.length,
        failed: failed.length,
        cancelled: cancelled.length,
        blocked: blocked.length,
        taskCompletionRate: metrics.length ? completed.length / metrics.length : 0,
        agentReliability: metrics.length ? completed.length / metrics.length : 0,
        averageDurationMs: average(metrics.map((metric) => metric.durationMs)),
        inputTokens: metrics.reduce((total, metric) => total + metric.inputTokens, 0),
        outputTokens: metrics.reduce((total, metric) => total + metric.outputTokens, 0),
        totalTokens: metrics.reduce((total, metric) => total + metric.totalTokens, 0),
        toolCalls: metrics.reduce((total, metric) => total + metric.toolCalls, 0),
        retries: metrics.reduce((total, metric) => total + metric.retries, 0),
        costUsd: metrics.reduce((total, metric) => total + metric.costUsd, 0),
        averageOutputQuality: average(evaluateValues('outputQuality')),
        averageAccuracy: average(evaluateValues('accuracy')),
        averageReliability: average(evaluateValues('reliability')),
        averageTaskCompletion: average(evaluateValues('taskCompletion')),
      },
      modelUsage: Object.fromEntries([...metrics.reduce((usage, metric) => {
        if (!metric.model) return usage;
        usage.set(metric.model, (usage.get(metric.model) || 0) + 1);
        return usage;
      }, new Map()).entries()].sort()),
      byWorkflow,
      byFrameworkVersion,
    };
  }
}

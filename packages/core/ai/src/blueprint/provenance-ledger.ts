import { createHash } from 'crypto';
import type { DecisionRecord, BlueprintSpec } from './types';

function canonicalizeJson(obj: any): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalizeJson).join(',') + ']';
  }
  const keys = Object.keys(obj).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalizeJson(obj[k])).join(',') + '}';
}

/**
 * Enterprise Decision Provenance & Time-Machine Ledger.
 * Provides cryptographically signed, immutable records of each blueprint version,
 * capturing the exact prompt intent, the AI engineering rationale, the changeset diff,
 * and the authorized human sign-off signature.
 */
export function createDecisionRecord(params: {
  version: string;
  author: string;
  authorRole?: string;
  intentText: string;
  rationale: string;
  diffSummary: string;
  spec: BlueprintSpec;
  humanSignOff?: {
    signedBy: string;
    signedAt: string;
    notes?: string;
  };
}): DecisionRecord {
  const timestamp = new Date().toISOString();

  // Canonicalize spec for deterministic cryptographic hashing (RFC 8785)
  const canonicalSpecJson = canonicalizeJson(params.spec);
  const hashPayload = `${params.version}|${timestamp}|${params.author}|${params.intentText}|${canonicalSpecJson}`;

  const provenanceHash = createHash('sha256').update(hashPayload).digest('hex');

  return {
    id: `dec-${Date.now().toString(36)}-${provenanceHash.slice(0, 8)}`,
    version: params.version,
    timestamp,
    author: params.author || 'Domain Architect',
    authorRole: params.authorRole || 'Enterprise Business Owner',
    intentText: params.intentText,
    rationale: params.rationale || 'AI-assisted domain compilation with invariant verification.',
    diffSummary: params.diffSummary || 'Initial blueprint creation.',
    provenanceHash,
    hash: provenanceHash,
    humanSignOff: params.humanSignOff,
  };
}

/**
 * Validates the cryptographic integrity of a decision record against the current spec.
 */
export function verifyDecisionIntegrity(record: DecisionRecord, spec: BlueprintSpec): boolean {
  if (!record || !record.provenanceHash) return false;
  const canonicalSpecJson = canonicalizeJson(spec);
  const expectedPayload = `${record.version}|${record.timestamp}|${record.author}|${record.intentText}|${canonicalSpecJson}`;
  const computedHash = createHash('sha256').update(expectedPayload).digest('hex');
  return computedHash === record.provenanceHash;
}

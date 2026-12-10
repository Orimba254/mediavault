// Mock field upload endpoint. Edit here to replace this simulation with an approved authenticated API later.
export async function mockUpload(record, { online = globalThis.navigator?.onLine !== false, simulateFailure = false } = {}) {
  if (!online) throw new Error('Offline — submission remains on this device.');
  if (simulateFailure) throw new Error('Simulated connection failure. Turn off failure simulation and retry.');
  // Deliberately no network request and no transfer of file bytes.
  return { receiptId: `mock-${record.id}`, receivedAt: new Date().toISOString(), destination: 'local-mock-endpoint', reviewStatus: 'pending-review' };
}

/**
 * SHARED REACT DESIGN SYSTEM - primary owner: Aserona Core Platform.
 *
 * Placeholder created by the Demand vertical (Aserona Demand Service) only so the
 * demand feature can be built and tested against the shared component contract.
 * Replace with the owner's implementation on integration.
 */
export function LoadingState({ label, message }: { label?: string; message?: string }) {
  const text = label ?? message ?? 'Loading…';
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      {text}
    </div>
  );
}

export default LoadingState;

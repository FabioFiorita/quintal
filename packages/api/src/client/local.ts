export function localControls<Operation extends string>() {
  const nextCall = new Map<Operation, () => Promise<void>>();

  function setNext(operation: Operation, action: () => Promise<void>) {
    if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
    nextCall.set(operation, action);
  }

  return {
    runNext: async (operation: Operation) => {
      const action = nextCall.get(operation);
      nextCall.delete(operation);
      await action?.();
    },
    holdNext: (operation: Operation) => {
      let resolve = () => {};
      const promise = new Promise<void>((done) => {
        resolve = done;
      });
      setNext(operation, () => promise);
      return resolve;
    },
    failNext: (operation: Operation, error: Error) => {
      setNext(operation, () => Promise.reject(error));
    },
  };
}

/** Real and fake clocks so the engine can cancel timers safely. */

export function createRealClock() {
  const timers = new Set();
  return {
    now() {
      return Date.now();
    },
    schedule(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, Math.max(0, ms));
      timers.add(id);
      return id;
    },
    clearAll() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    },
  };
}

export function createFakeClock(start = 0) {
  let now = start;
  let nextId = 1;
  const jobs = new Map();

  function runDue() {
    let progressed = true;
    while (progressed) {
      progressed = false;
      const due = [...jobs.entries()]
        .filter(([, job]) => job.at <= now)
        .sort((a, b) => a[1].at - b[1].at || a[0] - b[0]);
      for (const [id, job] of due) {
        if (!jobs.has(id)) continue;
        jobs.delete(id);
        job.fn();
        progressed = true;
      }
    }
  }

  return {
    now() {
      return now;
    },
    schedule(fn, ms) {
      const id = nextId++;
      jobs.set(id, { at: now + Math.max(0, ms), fn });
      return id;
    },
    clearAll() {
      jobs.clear();
    },
    advance(ms) {
      const target = now + Math.max(0, ms);
      while (true) {
        const upcoming = [...jobs.values()]
          .map((job) => job.at)
          .filter((at) => at <= target)
          .sort((a, b) => a - b)[0];
        if (upcoming === undefined) break;
        now = upcoming;
        runDue();
      }
      now = target;
      runDue();
    },
    pending() {
      return jobs.size;
    },
  };
}

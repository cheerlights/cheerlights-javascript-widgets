// One CheerLights Live connection for the whole widgets page. The widgets on it (in same-site frames, and the village
// in the page) listen here through CheerLightsPixel.live() instead of each opening a connection: CheerLights Live
// allows 20 open connections from one address, and a household shares one. Loaded in <head>, before any widget.
"use strict";
(function () {
  const listeners = new Set();
  let last = null;

  function tell(fn, data) {
    try { fn(data); } catch (error) { console.error("A CheerLights widget failed on a color", error); }
  }

  // EventSource reconnects by itself after a network blip or a server restart.
  const feed = new EventSource("https://wss.cheerlights.com");
  feed.onmessage = (event) => {
    last = event.data;
    listeners.forEach((fn) => tell(fn, last));
  };

  window.CheerLightsShared = {
    // onData gets each message's JSON text, starting with the latest one if a color is already in.
    subscribe(onData) {
      listeners.add(onData);
      if (last !== null) {
        const data = last;
        setTimeout(() => { if (listeners.has(onData)) tell(onData, data); }, 0);
      }
      return () => { listeners.delete(onData); };
    },
  };
})();

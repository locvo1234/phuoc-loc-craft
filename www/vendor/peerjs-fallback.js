(function (global) {
  "use strict";
  if (typeof global.Peer !== "undefined") return;

  class OfflinePeer {
    constructor(id, options) {
      this.id = id || null;
      this.options = options || {};
      this.open = false;
      this.destroyed = false;
      this.disconnected = true;
      this._listeners = {};
      setTimeout(() => {
        this._emit("error", {
          type: "network",
          message: "PeerJS unavailable offline. Multiplayer requires internet."
        });
      }, 0);
    }
    on(event, fn) {
      if (!this._listeners[event]) this._listeners[event] = [];
      this._listeners[event].push(fn);
      return this;
    }
    off(event, fn) {
      if (!this._listeners[event]) return this;
      this._listeners[event] = this._listeners[event].filter((cb) => cb !== fn);
      return this;
    }
    _emit(event, payload) {
      (this._listeners[event] || []).forEach((cb) => {
        try { cb(payload); } catch (_) {}
      });
    }
    connect() {
      const dummyConn = {
        open: false,
        on(ev, fn) {
          if (ev === "error") {
            setTimeout(() => fn({ type: "network", message: "Offline" }), 0);
          }
          return this;
        },
        send() {},
        close() {}
      };
      return dummyConn;
    }
    disconnect() { this.disconnected = true; }
    reconnect() {}
    destroy() { this.destroyed = true; }
  }

  global.Peer = OfflinePeer;
  global.__PLC_PEERJS_OFFLINE__ = true;
})(typeof window !== "undefined" ? window : globalThis);

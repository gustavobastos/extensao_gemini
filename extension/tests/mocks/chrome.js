/**
 * Mock completo in-memory das APIs do Chrome para testes em ambiente Node.js.
 */

class EventMock {
  constructor() {
    this.listeners = [];
  }

  addListener(fn) {
    if (typeof fn === "function" && !this.listeners.includes(fn)) {
      this.listeners.push(fn);
    }
  }

  removeListener(fn) {
    this.listeners = this.listeners.filter((l) => l !== fn);
  }

  hasListener(fn) {
    return this.listeners.includes(fn);
  }

  async dispatch(...args) {
    for (const listener of this.listeners) {
      await listener(...args);
    }
  }

  clear() {
    this.listeners = [];
  }
}

export function createChromeMock() {
  const store = {};
  const alarms = new Map();
  const tabs = new Map();
  let nextTabId = 100;

  const mock = {
    _reset() {
      for (const k of Object.keys(store)) delete store[k];
      alarms.clear();
      tabs.clear();
      this.alarms.onAlarm.clear();
      this.tabs.onRemoved.clear();
      this.tabs.onUpdated.clear();
      this.runtime.onInstalled.clear();
      this.runtime.onMessage.clear();
      this.runtime.lastError = null;
    },

    runtime: {
      lastError: null,
      onInstalled: new EventMock(),
      onMessage: new EventMock(),

      async sendMessage(message, callback) {
        let responded = false;
        let responseData = undefined;
        const sender = { id: "test-extension-id" };

        for (const listener of this.onMessage.listeners) {
          const sendResponse = (res) => {
            responded = true;
            responseData = res;
          };
          const maybePromise = listener(message, sender, sendResponse);
          if (maybePromise && typeof maybePromise.then === "function") {
            const asyncRes = await maybePromise;
            if (asyncRes !== undefined && !responded) {
              responded = true;
              responseData = asyncRes;
            }
          }
        }

        if (callback) {
          callback(responseData);
        }
        return responseData;
      }
    },

    storage: {
      local: {
        get(keys, callback) {
          let result = {};
          if (!keys) {
            result = { ...store };
          } else if (typeof keys === "string") {
            if (keys in store) result[keys] = store[keys];
          } else if (Array.isArray(keys)) {
            for (const k of keys) {
              if (k in store) result[k] = store[k];
            }
          } else if (typeof keys === "object") {
            for (const k of Object.keys(keys)) {
              result[k] = k in store ? store[k] : keys[k];
            }
          }
          if (callback) {
            callback(result);
          }
          return Promise.resolve(result);
        },

        set(items, callback) {
          if (items && typeof items === "object") {
            for (const [k, v] of Object.entries(items)) {
              store[k] = v;
            }
          }
          if (callback) {
            callback();
          }
          return Promise.resolve();
        },

        remove(keys, callback) {
          const list = Array.isArray(keys) ? keys : [keys];
          for (const k of list) {
            delete store[k];
          }
          if (callback) {
            callback();
          }
          return Promise.resolve();
        },

        clear(callback) {
          for (const k of Object.keys(store)) {
            delete store[k];
          }
          if (callback) {
            callback();
          }
          return Promise.resolve();
        },

        _getStore() {
          return { ...store };
        }
      }
    },

    alarms: {
      onAlarm: new EventMock(),

      create(name, options) {
        alarms.set(name, {
          name,
          periodInMinutes: options?.periodInMinutes,
          delayInMinutes: options?.delayInMinutes,
          scheduledTime: Date.now() + ((options?.delayInMinutes || options?.periodInMinutes || 1) * 60000)
        });
      },

      clear(name, callback) {
        const existed = alarms.delete(name);
        if (callback) callback(existed);
        return Promise.resolve(existed);
      },

      get(name, callback) {
        const alarm = alarms.get(name) || null;
        if (callback) callback(alarm);
        return Promise.resolve(alarm);
      },

      getAll(callback) {
        const list = Array.from(alarms.values());
        if (callback) callback(list);
        return Promise.resolve(list);
      },

      _getAlarms() {
        return new Map(alarms);
      }
    },

    tabs: {
      onRemoved: new EventMock(),
      onUpdated: new EventMock(),

      create(options, callback) {
        const id = ++nextTabId;
        const tab = {
          id,
          url: options?.url || "about:blank",
          active: options?.active ?? true,
          status: "complete"
        };
        tabs.set(id, tab);
        if (callback) callback(tab);
        return Promise.resolve(tab);
      },

      remove(tabId, callback) {
        const existed = tabs.delete(tabId);
        if (!existed) {
          const err = new Error(`No tab with id: ${tabId}`);
          if (callback) {
            mock.runtime.lastError = err;
            try {
              callback();
            } finally {
              mock.runtime.lastError = null;
            }
            return Promise.resolve();
          }
          return Promise.reject(err);
        }
        if (callback) callback();
        return Promise.resolve();
      },

      get(tabId, callback) {
        const tab = tabs.get(tabId);
        if (!tab) {
          const err = new Error(`No tab with id: ${tabId}`);
          if (callback) {
            mock.runtime.lastError = err;
            try {
              callback(undefined);
            } finally {
              mock.runtime.lastError = null;
            }
            return Promise.resolve(undefined);
          }
          return Promise.reject(err);
        }
        if (callback) callback(tab);
        return Promise.resolve(tab);
      },

      _getTabs() {
        return new Map(tabs);
      }
    }
  };

  return mock;
}

// Fictional local test fixture; never connects to Atlassian Cloud.
export const state = new Map();
export const kvs = {
  async get(k) { const v = state.get(k); return v === undefined ? undefined : structuredClone(v); },
  async set(k,v,o) {
    if (o?.keyPolicy === 'FAIL_IF_EXISTS' && state.has(k)) throw Error('conflict');
    state.set(k, structuredClone(v));
  },
  query() {
    let prefix = '', count = 100, cursor = 0;
    return {
      where(_key,c) { prefix=c;return this; },
      limit(n) { count=n;return this; },
      cursor(c) { cursor=Number(c);return this; },
      async getMany() {
        const all = [...state.entries()].filter(([k])=>k.startsWith(prefix)).sort(([a],[b])=>a.localeCompare(b));
        return {results:all.slice(cursor,cursor+count).map(([key,value])=>({key,value:structuredClone(value)})),nextCursor:cursor+count<all.length?String(cursor+count):undefined};
      }
    };
  }
};
export const WhereConditions = { beginsWith: (x)=>x };

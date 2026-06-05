// background/macro-store.js — Store and replay recorded macros

export class MacroStore {
  constructor() {
    this.macros = [];
    this._loaded = false;
  }

  async ensureLoaded() {
    if (this._loaded) return;
    const data = await chrome.storage.local.get(['macros']);
    this.macros = data.macros || [];
    this._loaded = true;
  }

  async save(macro) {
    await this.ensureLoaded();
    macro.id = `macro_${Date.now()}`;
    macro.createdAt = Date.now();
    this.macros.push(macro);
    await chrome.storage.local.set({ macros: this.macros });
    return macro;
  }

  async getAll() {
    await this.ensureLoaded();
    return this.macros;
  }

  async get(id) {
    await this.ensureLoaded();
    return this.macros.find(m => m.id === id);
  }

  async remove(id) {
    await this.ensureLoaded();
    this.macros = this.macros.filter(m => m.id !== id);
    await chrome.storage.local.set({ macros: this.macros });
  }

  async rename(id, newName) {
    await this.ensureLoaded();
    const macro = this.macros.find(m => m.id === id);
    if (macro) {
      macro.name = newName;
      await chrome.storage.local.set({ macros: this.macros });
    }
  }
}

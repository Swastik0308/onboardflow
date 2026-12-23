import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const emptyData = () => ({ workflows: [], reminders: [] });

export class Store {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this.data = emptyData();
    this.ready = null;
    this.queue = Promise.resolve();
  }

  async init() {
    if (!this.ready) {
      this.ready = (async () => {
        await mkdir(path.dirname(this.filePath), { recursive: true });
        try {
          const raw = await readFile(this.filePath, 'utf8');
          const parsed = JSON.parse(raw);
          this.data = {
            workflows: Array.isArray(parsed.workflows) ? parsed.workflows : [],
            reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
          };
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          await this.persist(this.data);
        }
      })();
      this.ready.catch(() => {
        this.ready = null;
      });
    }
    return this.ready;
  }

  async snapshot() {
    await this.init();
    return structuredClone(this.data);
  }

  async transact(mutator) {
    await this.init();
    const operation = this.queue.then(async () => {
      const next = structuredClone(this.data);
      const result = await mutator(next);
      await this.persist(next);
      this.data = next;
      return result;
    });
    this.queue = operation.then(() => undefined, () => undefined);
    return operation;
  }

  async persist(data) {
    const temporary = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await rename(temporary, this.filePath);
  }
}

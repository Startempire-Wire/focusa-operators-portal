/** Coalesce explicit opens. Never load a connector merely by creating its host.
 * @param {import('./context').UtilityLoader | undefined} load
 */
export function lazyConnection(load) {
 /** @type {import('./context').UtilityComponent | undefined} */
 let result;
 /** @type {Promise<import('./context').UtilityComponent> | undefined} */
 let pending;
 return {
  async open() {
   if (result) return result;
   if (!load) return null;
   if (!pending) pending = Promise.resolve().then(load).then(value => {
    if (!value || typeof value.component !== 'function') throw new Error('connection_unavailable');
    result = value; return value;
   }).finally(() => { pending = undefined; });
   return pending;
  }
 };
}
/** Only canonical same-origin guide files are allowed; never embed external content. @param {unknown} value */
export function guidePath(value = '/user-guide.html') {
 return typeof value === 'string' && /^\/(?!\/)[a-zA-Z0-9/_-]+\.html$/.test(value) ? value : '/user-guide.html';
}

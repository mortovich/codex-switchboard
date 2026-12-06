const { contextBridge, ipcRenderer } = require('electron');

const actions = ['state', 'language', 'glassStyle', 'edit', 'avatar', 'remove', 'signIn', 'importActive', 'activate', 'refresh', 'openLog', 'openCodex'];
const bridge = Object.fromEntries(actions.map(action => [action, async arg => {
  const { result, error } = await ipcRenderer.invoke('switchboard:' + action, arg);
  if (error) throw new Error(error);
  return result;
}]));

bridge.control = action => ipcRenderer.send('switchboard:window', action);
contextBridge.exposeInMainWorld('switchboard', bridge);

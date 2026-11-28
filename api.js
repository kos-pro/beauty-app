// Вставь сюда свою чистую ссылку (БЕЗ /u/3, заканчивается на /exec)
const API_URL = 'https://script.google.com/macros/s/AKfycbw1HLy94YbfRaw2_M4wsZQ5i40I3uqC48dDpBeg9LK08PiubXJ-xYUqlf5xxkfUjCIn/exec';

const API = (() => {
  async function call(action, payload = {}) {
    const masterId = (typeof Platform !== 'undefined' && Platform.getMasterId)
      ? Platform.getMasterId()
      : 'm_01';

    const res = await fetch(API_URL, {
      method: 'POST',
      // text/plain обязателен для Google Apps Script, чтобы не было CORS-ошибки
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, masterId, payload })
    });

    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Ошибка сервера');
    return json.data;
  }

  return {
    getMasterPublic: () => call('getMasterPublic'),
    createBooking: (payload) => call('createBooking', payload),
    joinWaitlist: (payload) => call('joinWaitlist', payload),
    getClientHistory: (phone) => call('getClientHistory', { phone }),
    getAdminData: () => call('getAdminData'),
    updateBooking: (id, status) => call('updateBooking', { id, status }),
    addManualBooking: (payload) => call('addManualBooking', payload),
    toggleSlot: (dateIso, time) => call('toggleSlot', { dateIso, time }),
    saveExpense: (payload) => call('saveExpense', payload),
    deleteExpense: (id) => call('deleteExpense', { id }),
    saveClient: (payload) => call('saveClient', payload),
    saveProfile: (payload) => call('saveProfile', payload),
    saveService: (payload) => call('saveService', payload),
    deleteService: (id) => call('deleteService', { id })
  };
})();

const Platform = (() => {
  const params = new URLSearchParams(window.location.search);
  let current = 'web';
  let user = { id: null, name: '', platform: 'web', initData: '' };

  function detect() {
    if (window.Telegram?.WebApp?.initData) {
      current = 'telegram';
      const tg = window.Telegram.WebApp;
      const u = tg.initDataUnsafe?.user || {};
      user = { id: u.id ? String(u.id) : null, name: u.first_name || '', platform: 'telegram', initData: tg.initData };
      return;
    }
    if (window.WebApp && (window.WebApp.initData || window.WebApp.initDataUnsafe)) {
      current = 'max';
      const max = window.WebApp;
      const u = max.initDataUnsafe?.user || {};
      user = { id: u.id ? String(u.id) : null, name: u.first_name || u.name || '', platform: 'max', initData: max.initData || '' };
      return;
    }
    if (params.has('vk_user_id')) {
      current = 'vk';
      user = { id: params.get('vk_user_id'), name: '', platform: 'vk', initData: window.location.search };
      return;
    }
    current = 'web';
    user = { id: null, name: '', platform: 'web', initData: '' };
  }

  return {
    init() {
      detect();
      if (current === 'telegram') {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
      } else if (current === 'max' && typeof window.WebApp.ready === 'function') {
        window.WebApp.ready();
      } else if (current === 'vk' && window.vkBridge) {
        window.vkBridge.send('VKWebAppInit');
      }
      return user;
    },

    getPlatform() { return current; },
    getUser() { return user; },

    getMasterId() {
      const tgStart = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
      const maxStart = window.WebApp?.initDataUnsafe?.start_param;
      return params.get('master') || params.get('start') || params.get('ref') || tgStart || maxStart || 'm_01';
    },

    // Виброотклик: 'light' | 'medium' | 'success' | 'error'
    haptic(type = 'light') {
      try {
        if (current === 'telegram' && window.Telegram.WebApp.HapticFeedback) {
          const hf = window.Telegram.WebApp.HapticFeedback;
          if (type === 'success' || type === 'error') hf.notificationOccurred(type);
          else hf.impactOccurred(type);
          return;
        }
        if (current === 'vk' && window.vkBridge) {
          window.vkBridge.send('VKWebAppTapticImpactOccurred', { style: type === 'medium' ? 'medium' : 'light' });
          return;
        }
        if (navigator.vibrate) {
          if (type === 'success') navigator.vibrate([15, 40, 20]);
          else if (type === 'error') navigator.vibrate([30, 40, 30]);
          else navigator.vibrate(12);
        }
      } catch (_) {}
    },

    openLink(url) {
      if (!url) return;
      if (current === 'telegram' && window.Telegram.WebApp.openLink) window.Telegram.WebApp.openLink(url);
      else if (current === 'max' && window.WebApp.openLink) window.WebApp.openLink(url);
      else window.open(url, '_blank');
    },

    close() {
      if (current === 'telegram') window.Telegram.WebApp.close();
      else if (current === 'max' && window.WebApp.close) window.WebApp.close();
      else window.history.back();
    }
  };
})();

// Универсальный адаптер для Telegram, MAX, ВКонтакте и обычного браузера
const Platform = (() => {
  const params = new URLSearchParams(window.location.search);
  let current = 'web';
  let user = { id: null, name: '', platform: 'web', initData: '' };

  function detect() {
    // 1. Telegram Mini App
    if (window.Telegram?.WebApp?.initData) {
      current = 'telegram';
      const tg = window.Telegram.WebApp;
      const u = tg.initDataUnsafe?.user || {};
      user = {
        id: u.id ? String(u.id) : null,
        name: u.first_name || '',
        platform: 'telegram',
        initData: tg.initData
      };
      return;
    }

    // 2. MAX Mini App (MAX Bridge)
    if (window.WebApp && (window.WebApp.initData || window.WebApp.initDataUnsafe)) {
      current = 'max';
      const max = window.WebApp;
      const u = max.initDataUnsafe?.user || {};
      user = {
        id: u.id ? String(u.id) : null,
        name: u.first_name || u.name || '',
        platform: 'max',
        initData: max.initData || ''
      };
      return;
    }

    // 3. ВКонтакте (VK Mini Apps)
    if (params.has('vk_user_id')) {
      current = 'vk';
      user = {
        id: params.get('vk_user_id'),
        name: '',
        platform: 'vk',
        initData: window.location.search
      };
      return;
    }

    // 4. Обычный браузер (WhatsApp, Авито, прямая ссылка)
    current = 'web';
    user = { id: null, name: '', platform: 'web', initData: '' };
  }

  return {
    init() {
      detect();
      if (current === 'telegram') {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
      } else if (current === 'max') {
        if (typeof window.WebApp.ready === 'function') window.WebApp.ready();
      } else if (current === 'vk' && window.vkBridge) {
        window.vkBridge.send('VKWebAppInit');
      }
      return user;
    },

    getPlatform() {
      return current;
    },

    getUser() {
      return user;
    },

    // Достаёт ID мастера из диплинка (?master=m_01, ?start=m_01 или start_param в TG)
    getMasterId() {
      const tgStart = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
      const maxStart = window.WebApp?.initDataUnsafe?.start_param;
      return params.get('master') || params.get('start') || params.get('ref') || tgStart || maxStart || 'm_01';
    },

    // Нативное открытие внешних ссылок (например, СБП)
    openLink(url) {
      if (!url) return;
      if (current === 'telegram' && window.Telegram.WebApp.openLink) {
        window.Telegram.WebApp.openLink(url);
      } else if (current === 'max' && window.WebApp.openLink) {
        window.WebApp.openLink(url);
      } else {
        window.open(url, '_blank');
      }
    },

    close() {
      if (current === 'telegram') window.Telegram.WebApp.close();
      else if (current === 'max' && window.WebApp.close) window.WebApp.close();
      else window.history.back();
    }
  };
})();

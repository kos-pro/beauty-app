// Единый слой API (v2). Позже заменим localStorage на fetch() к Google Apps Script.
const API = (() => {
  const DB_KEY = 'beauty_mvp_db_v2';

  function normPhone(p) {
    return String(p || '').replace(/\D/g, '');
  }

  function createInitialDB() {
    const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const defaultTimes = ['10:00', '13:00', '16:00', '19:00'];
    const schedule = [];
    const now = new Date();

    for (let i = 0; i < 31; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      schedule.push({
        iso,
        num: d.getDate(),
        mon: months[d.getMonth()],
        day: days[d.getDay()],
        label: `${d.getDate()} ${months[d.getMonth()]} (${days[d.getDay()]})`,
        slots: defaultTimes.map((t, idx) => ({
          t,
          open: i === 2 ? false : !(i === 0 && idx === 0)
        }))
      });
    }

    return {
      profile: {
        name: 'Анна • Ресницы и брови',
        publicLocation: 'р-н Соцгород',
        exactAddress: 'ул. Ленина, д. 15, кв. 42 (домофон 42К)',
        sbpLink: ''
      },
      services: [
        { id: 1, name: 'Наращивание 2D', duration: '2 ч', price: 2200 },
        { id: 2, name: 'Наращивание 3D', duration: '2 ч 30 мин', price: 2500 },
        { id: 3, name: 'Ламинирование ресниц', duration: '1 ч 15 мин', price: 1600 },
        { id: 4, name: 'Коррекция + окрашивание бровей', duration: '45 мин', price: 900 }
      ],
      clients: [
        { id: 1, name: 'Елена Смирнова', phone: '+79991112233', note: 'Изгиб D, 9-12 мм. Всегда вовремя.', blacklisted: false, visits: 4 },
        { id: 2, name: 'Ксения', phone: '+79995556677', note: '⚠️ Аллергия на обычный клей!', blacklisted: false, visits: 2 }
      ],
      schedule,
      bookings: [
        {
          id: 101, dateIso: schedule[0].iso, dateLabel: schedule[0].label, time: '10:00',
          name: 'Елена Смирнова', phone: '+79991112233', service: 'Наращивание 2D',
          price: 2200, status: 'confirmed', note: 'Изгиб D, 9-12 мм'
        }
      ],
      expenses: [
        { id: 1, title: 'Ресницы + клей Barbara', sum: 4800, date: '20 ноя' },
        { id: 2, title: 'Патчи и микробраши', sum: 2700, date: '12 ноя' }
      ],
      waitlist: [],
      earnedBase: 40600
    };
  }

  function load() {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const db = createInitialDB();
      save(db);
      return db;
    }
    return JSON.parse(raw);
  }

  function save(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  return {
    async getMasterPublic() {
      const db = load();
      return { profile: db.profile, services: db.services, schedule: db.schedule };
    },

    async createBooking({ serviceId, dateIso, time, name, phone, comment }) {
      const db = load();
      const digits = normPhone(phone);

      // Проверка чёрного списка по номеру телефона
      let client = db.clients.find(c => normPhone(c.phone) === digits && digits.length >= 10);
      if (client && client.blacklisted) {
        throw new Error('Онлайн-запись для этого номера недоступна. Напишите мастеру лично.');
      }

      const day = db.schedule.find(d => d.iso === dateIso);
      const slot = day?.slots.find(s => s.t === time);
      if (!slot || !slot.open) throw new Error('Это окошко уже заняли');

      const service = db.services.find(s => s.id === serviceId);
      slot.open = false;

      // Склейка или создание клиента в базе
      if (client) {
        client.visits = (client.visits || 0) + 1;
        if (name) client.name = name;
      } else {
        db.clients.unshift({
          id: Date.now(), name, phone, note: comment || '', blacklisted: false, visits: 1
        });
      }

      const booking = {
        id: Date.now(),
        dateIso,
        dateLabel: day.label,
        time,
        name,
        phone,
        service: service.name,
        price: service.price,
        status: 'pending',
        note: comment || 'Запись через WebApp'
      };
      db.bookings.unshift(booking);
      save(db);
      return { booking, exactAddress: db.profile.exactAddress };
    },

    async joinWaitlist({ dateIso, name, phone }) {
      const db = load();
      db.waitlist.push({ id: Date.now(), dateIso, name, phone });
      save(db);
      return { ok: true };
    },

    async getAdminData() {
      const db = load();
      const activeBookings = db.bookings.filter(b => b.status !== 'cancelled');
      const forecast = activeBookings.reduce((sum, b) => sum + Number(b.price || 0), 0);
      return {
        profile: db.profile,
        services: db.services,
        clients: db.clients,
        bookings: activeBookings,
        schedule: db.schedule,
        expenses: db.expenses,
        earned: db.earnedBase,
        forecast
      };
    },

    async updateBooking(id, status) {
      const db = load();
      const b = db.bookings.find(x => x.id === id);
      if (!b) return;
      b.status = status;
      if (status === 'cancelled') {
        const day = db.schedule.find(d => d.iso === b.dateIso);
        const slot = day?.slots.find(s => s.t === b.time);
        if (slot) slot.open = true;
      }
      save(db);
      return { ok: true };
    },

    async addManualBooking({ dateIso, time, name, service, price }) {
      const db = load();
      const day = db.schedule.find(d => d.iso === dateIso) || db.schedule[0];
      const slot = day.slots.find(s => s.t === time);
      if (slot) slot.open = false;

      db.bookings.unshift({
        id: Date.now(),
        dateIso: day.iso,
        dateLabel: day.label,
        time,
        name,
        phone: '',
        service: service || 'Услуга',
        price: Number(price) || 2000,
        status: 'confirmed',
        note: 'Записана вручную'
      });
      save(db);
      return { ok: true };
    },

    async toggleSlot(dateIso, time) {
      const db = load();
      const day = db.schedule.find(d => d.iso === dateIso);
      const slot = day?.slots.find(s => s.t === time);
      if (slot) slot.open = !slot.open;
      save(db);
      return { ok: true };
    },

    async saveExpense({ id, title, sum }) {
      const db = load();
      if (id === null) {
        db.expenses.unshift({ id: Date.now(), title, sum: Number(sum), date: 'Сегодня' });
      } else {
        const item = db.expenses.find(e => e.id === id);
        if (item) { item.title = title; item.sum = Number(sum); }
      }
      save(db);
      return { ok: true };
    },

    async deleteExpense(id) {
      const db = load();
      db.expenses = db.expenses.filter(e => e.id !== id);
      save(db);
      return { ok: true };
    },

    async saveClient({ id, name, phone, note, blacklisted }) {
      const db = load();
      const c = db.clients.find(x => x.id === id);
      if (c) {
        c.name = name;
        c.phone = phone;
        c.note = note;
        c.blacklisted = Boolean(blacklisted);
      }
      save(db);
      return { ok: true };
    },

    async saveProfile(profile) {
      const db = load();
      db.profile = { ...db.profile, ...profile };
      save(db);
      return { ok: true };
    },

    async saveService({ id, name, duration, price }) {
      const db = load();
      if (id === null) {
        db.services.push({ id: Date.now(), name, duration, price: Number(price) });
      } else {
        const s = db.services.find(x => x.id === id);
        if (s) { s.name = name; s.duration = duration; s.price = Number(price); }
      }
      save(db);
      return { ok: true };
    },

    async deleteService(id) {
      const db = load();
      db.services = db.services.filter(x => x.id !== id);
      save(db);
      return { ok: true };
    }
  };
})();

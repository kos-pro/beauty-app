// Единый слой API. Сейчас работает на localStorage, позже заменим на fetch() к Google Apps Script.
const API = (() => {
  const DB_KEY = 'beauty_mvp_db_v1';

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
          open: i === 2 ? false : !(i === 0 && idx === 0) // 3-й день занят для теста листа ожидания
        }))
      });
    }

    return {
      services: [
        { id: 1, name: 'Наращивание 2D', duration: '2 ч', price: 2200 },
        { id: 2, name: 'Наращивание 3D', duration: '2 ч 30 мин', price: 2500 },
        { id: 3, name: 'Ламинирование ресниц', duration: '1 ч 15 мин', price: 1600 },
        { id: 4, name: 'Коррекция + окрашивание бровей', duration: '45 мин', price: 900 }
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
      return { services: db.services, schedule: db.schedule };
    },

    async createBooking({ serviceId, dateIso, time, name, phone, comment }) {
      const db = load();
      const day = db.schedule.find(d => d.iso === dateIso);
      const slot = day?.slots.find(s => s.t === time);
      if (!slot || !slot.open) throw new Error('Это окошко уже заняли');

      const service = db.services.find(s => s.id === serviceId);
      slot.open = false;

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
      return booking;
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
      // При отмене автоматически возвращаем окошко в свободные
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
    }
  };
})();

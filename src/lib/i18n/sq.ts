export const sq = {
  appName: "LalVexa VetPet",
  poweredBy: "Teknologji për një kujdes më të mirë.",
  nav: {
    dashboard: "Paneli",
    patients: "Pacientët",
    clients: "Klientët",
    appointments: "Takimet",
    invoices: "Faturat",
    reports: "Raportet",
    settings: "Cilësimet",
  },
  auth: {
    title: "Hyr në klinikë",
    subtitle: "Menaxho pacientët, takimet dhe faturat nga një panel i vetëm.",
    email: "Email",
    password: "Fjalëkalimi",
    submit: "Hyr",
    submitting: "Duke hyrë…",
    invalid: "Email ose fjalëkalimi është i pasaktë.",
    locked: "Shumë tentativa. Provo sërish pas disa minutash.",
    generic: "Hyrja dështoi. Provo përsëri.",
  },
  search: {
    placeholder: "Kërko pacient, klient ose faturë…",
    empty: "Nuk u gjet asnjë rezultat.",
    hint: "Ctrl+K",
  },
  empty: {
    patients: "Nuk ka pacientë të regjistruar ende.",
    clients: "Nuk ka klientë të regjistruar ende.",
    appointments: "Nuk ka takime për këtë ditë.",
    invoices: "Nuk ka fatura për të shfaqur.",
    notifications: "Nuk ke njoftime të reja.",
  },
};

type DeepString<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepString<T[K]>;
};

export type Messages = DeepString<typeof sq>;

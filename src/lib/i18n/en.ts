import type { Messages } from "./sq";

export const en: Messages = {
  appName: "LalVexa VetPet",
  poweredBy: "Technology for better care.",
  nav: {
    dashboard: "Dashboard",
    patients: "Patients",
    clients: "Clients",
    appointments: "Appointments",
    invoices: "Invoices",
    reports: "Reports",
    settings: "Settings",
  },
  auth: {
    title: "Sign in to the clinic",
    subtitle: "Manage patients, appointments and invoices from one workspace.",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    submitting: "Signing in…",
    invalid: "Email or password is incorrect.",
    locked: "Too many attempts. Try again in a few minutes.",
    generic: "Sign-in failed. Please try again.",
  },
  search: {
    placeholder: "Search patients, clients or invoices…",
    empty: "No results found.",
    hint: "Ctrl+K",
  },
  empty: {
    patients: "No patients have been registered yet.",
    clients: "No clients have been registered yet.",
    appointments: "There are no appointments for this day.",
    invoices: "There are no invoices to show.",
    notifications: "You have no new notifications.",
  },
};

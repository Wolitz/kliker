import { ArrowLeftRight, Baby, CalendarCheck, ChartColumn, FileClock, History, House, Mail, Receipt, Settings, Shapes, SlidersHorizontal, UserRound, Users, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; key?: string };
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Danas", items: [
    { href: "/", label: "Početna", icon: House, key: "p" },
    { href: "/prisustvo", label: "Prisustvo", icon: CalendarCheck, key: "s" },
  ] },
  { group: "Novac", items: [
    { href: "/posta", label: "Pošta", icon: Mail, key: "m" },
    { href: "/zaduzenja", label: "Uplate roditelja", icon: Receipt, key: "u" },
    { href: "/racuni", label: "Računi za plaćanje", icon: FileClock, key: "r" },
    { href: "/transakcije", label: "Sve transakcije", icon: ArrowLeftRight, key: "t" },
    { href: "/izvestaji", label: "Izveštaji", icon: ChartColumn, key: "i" },
  ] },
  { group: "Deca i roditelji", items: [
    { href: "/deca", label: "Deca", icon: Baby, key: "d" },
    { href: "/roditelji", label: "Roditelji", icon: Users, key: "o" },
    { href: "/grupe", label: "Grupe", icon: Shapes, key: "g" },
  ] },
  { group: "Vrtić", items: [
    { href: "/zaposleni", label: "Zaposleni", icon: UserRound, key: "z" },
    { href: "/pravila", label: "Pravila razvrstavanja", icon: SlidersHorizontal },
    { href: "/dnevnik", label: "Dnevnik izmena", icon: History, key: "n" },
    { href: "/podesavanja", label: "Podešavanja", icon: Settings },
  ] },
];
export const GO_KEYS: Record<string, string> = Object.fromEntries(NAV.flatMap((g) => g.items).filter((i) => i.key).map((i) => [i.key!, i.href]));

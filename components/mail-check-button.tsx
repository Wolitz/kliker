"use client";
import { MailCheck } from "lucide-react";
import { checkMail } from "@/app/actions/mail";
import { ActionButton } from "@/components/action-button";

/** "Proveri poštu": preuzme nove poruke i odmah ih pročita. Rezultat se može poništiti. */
export function MailCheckButton({ variant = "primary" }: { variant?: "primary" | "glass" }) {
  return <ActionButton action={checkMail} goTo="/posta" variant={variant}><MailCheck />Proveri poštu</ActionButton>;
}

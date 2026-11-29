/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Icône de chaque titre de section de la leçon en cours, par identifiant de titre. */
    sectionIcons?: Map<string, string>;
  }
}

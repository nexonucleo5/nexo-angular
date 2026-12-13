import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { MetaSeo, montarMetaSeo } from './seo';
import { ConfigSeo } from './seo.config';

/** Aplica title, description, robots, canonical e Open Graph a cada navegação. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private iniciado = false;

  iniciar(): void {
    if (this.iniciado) return;
    this.iniciado = true;
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      const config = this.configDaRota(this.router.routerState.snapshot.root);
      this.aplicar(montarMetaSeo(config, e.urlAfterRedirects));
    });
  }

  private configDaRota(raiz: ActivatedRouteSnapshot): ConfigSeo | undefined {
    let atual: ActivatedRouteSnapshot = raiz;
    while (atual.firstChild) atual = atual.firstChild;
    return atual.data['seo'] as ConfigSeo | undefined;
  }

  private aplicar(m: MetaSeo): void {
    this.title.setTitle(m.title);
    this.meta.updateTag({ name: 'description', content: m.description });
    this.meta.updateTag({ name: 'robots', content: m.robots });
    this.meta.updateTag({ property: 'og:title', content: m.title });
    this.meta.updateTag({ property: 'og:description', content: m.description });
    this.meta.updateTag({ name: 'twitter:title', content: m.title });
    this.meta.updateTag({ name: 'twitter:description', content: m.description });
    if (m.ogUrl) this.meta.updateTag({ property: 'og:url', content: m.ogUrl });
    else this.meta.removeTag("property='og:url'");
    this.aplicarCanonical(m.canonical);
  }

  private aplicarCanonical(url: string | null): void {
    const links = Array.from(this.doc.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
    if (!url) {
      links.forEach((l) => l.remove());
      return;
    }
    const [primeiro, ...extras] = links;
    extras.forEach((l) => l.remove());
    const link = primeiro ?? this.doc.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', url);
    if (!primeiro) this.doc.head.appendChild(link);
  }
}

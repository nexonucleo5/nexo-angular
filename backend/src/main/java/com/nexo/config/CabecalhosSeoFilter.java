package com.nexo.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Aplica {@link PoliticaSeoHost} em toda resposta do monolito (espelho do nginx em
 * {@code docker/frontend}). Não toca em autenticação nem em rotas.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CabecalhosSeoFilter extends OncePerRequestFilter {

    private final Set<String> hostsProducao;

    public CabecalhosSeoFilter(
            @Value("${nexo.seo.hosts-producao:www.nexo-gestao-escolar.com.br,nexo-gestao-escolar.com.br}") String hosts) {
        this.hostsProducao = Arrays.stream(hosts.split(","))
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        PoliticaSeoHost.cabecalhos(req.getHeader("Host"), hostsProducao).forEach(res::setHeader);
        chain.doFilter(req, res);
    }
}

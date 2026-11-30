package com.nexo.config;

import com.nexo.security.JwtAuthFilter;
import com.nexo.security.TrocaSenhaObrigatoriaFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexo.service.RequisicaoLogFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ContentSecurityPolicyHeaderWriter;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.NegatedRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${nexo.cors.allowed-origins}")
    private List<String> allowedOrigins;

    /**
     * A liberação do /h2-console segue a mesma flag que liga o console. Antes o
     * permitAll era incondicional e só não vazava porque o perfil de produção
     * desliga o console em outro arquivo — bastava mexer no yml errado pra abrir.
     */
    @Value("${spring.h2.console.enabled:false}")
    private boolean h2ConsoleHabilitado;

    /** Resposta acima disso vira WARN no log do sistema; 0 desliga. */
    @Value("${nexo.logs.requisicao-lenta-ms:2000}")
    private long requisicaoLentaMs;

    /**
     * Angular injeta &lt;style&gt; por componente sem nonce — daí o 'unsafe-inline' em
     * style-src. Bootstrap e Bootstrap Icons saem do próprio bundle, então tudo (JS, CSS,
     * fontes, fotos, API, WebSocket e service worker) é same-origin.
     */
    private static final String CSP = String.join("; ",
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "font-src 'self'",
            "manifest-src 'self'",
            "worker-src 'self'",
            // blob: = anexos do chat (imagem e áudio), baixados com o token e exibidos
            // a partir de um object URL — <img>/<audio src> não enviam Authorization.
            "img-src 'self' data: blob:",
            "media-src 'self' blob:",
            "connect-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'self'");

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtAuthFilter jwtAuthFilter,
                                           ObjectMapper objectMapper) throws Exception {
        http
                // A API se autentica por header Bearer, que o navegador não anexa sozinho —
                // então não há superfície de CSRF nos endpoints protegidos. O único cookie do
                // sistema é o do refresh token, e ele é SameSite=Strict: requisição partida de
                // outro site não o carrega, logo /api/auth/refresh também não é forjável.
                .csrf(csrf -> csrf.disable())
                // O CORS é tratado pelo corsFilter() global, registrado fora do Spring
                // Security para que os cabeçalhos saiam mesmo quando a requisição termina
                // em exceção.
                .cors(cors -> cors.disable())
                .headers(headers -> headers
                        .frameOptions(frame -> frame.sameOrigin()) // h2-console
                        .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        // CSP fora do /h2-console: o console do H2 usa inline script/style próprios
                        // e só existe em dev — fica desligado em produção
                        // (spring.h2.console.enabled=false).
                        .addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
                                new NegatedRequestMatcher(
                                        PathPatternRequestMatcher.withDefaults().matcher("/h2-console/**")),
                                new ContentSecurityPolicyHeaderWriter(CSP))))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(eh -> eh.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .authorizeHttpRequests(auth -> {
                    // Com o console desligado o path é negado explicitamente: sem isso ele
                    // cairia no anyRequest().permitAll() lá embaixo e a flag não teria efeito
                    // nenhum sobre a autorização.
                    if (h2ConsoleHabilitado) {
                        auth.requestMatchers("/h2-console/**").permitAll();
                    } else {
                        auth.requestMatchers("/h2-console/**").denyAll();
                    }

                    // /logout é público: o cookie de refresh é a credencial, e o access token pode
                    // já ter expirado — exigi-lo deixava o refresh token vivo no servidor.
                    auth.requestMatchers("/api/auth/login", "/api/auth/refresh", "/api/auth/logout",
                            "/api/auth/esqueci-senha", "/api/auth/redefinir-senha").permitAll()
                            .requestMatchers("/error").permitAll()
                            // Sonda de monitor externo: só UP/DOWN, sem detalhe (ver SaudeController).
                            .requestMatchers(HttpMethod.GET, "/api/saude").permitAll()
                            .requestMatchers("/ws/**").permitAll() // handshake autenticado por ticket de uso único na query
                            // <img src> não envia header Authorization; o id da foto é um UUID
                            // aleatório, então não dá para enumerar as fotos dos usuários.
                            .requestMatchers(HttpMethod.GET, "/api/fotos/*").permitAll()

                            // API protegida; todo o resto (index.html, .js, .css, assets e as
                            // rotas do Angular) é público — é o frontend servido pelo monolito
                            .requestMatchers("/api/**").authenticated()
                            .anyRequest().permitAll();
                })
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(new TrocaSenhaObrigatoriaFilter(objectMapper), JwtAuthFilter.class)
                // Depois do JWT e da restrição da senha provisória, para já conhecer o usuário.
                // Instanciado aqui e não como @Component: como bean o Boot o registraria
                // também fora desta cadeia.
                .addFilterAfter(new RequisicaoLogFilter(requisicaoLentaMs), TrocaSenhaObrigatoriaFilter.class);

        return http.build();
    }

    @Bean
    public FilterRegistrationBean<CorsFilter> corsFilter() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins); // Usa a sua lista do application.properties
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        // Só o que o cliente manda de fato: curinga em allowedHeaders com
        // allowCredentials=true daria a qualquer origem permitida preflight para
        // headers arbitrários — superfície à toa.
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        // Retry-After: sem expô-lo, o cliente em outra origem (dev-server) não lê o tempo de
        // espera do 429 e só consegue mostrar uma mensagem genérica.
        config.setExposedHeaders(List.of("Content-Disposition", "Retry-After", RequisicaoLogFilter.CABECALHO));
        config.setAllowCredentials(true); // Garante o tráfego do cookie do Refresh Token

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);

        // Registra o CorsFilter globalmente, FORA do Spring Security
        FilterRegistrationBean<CorsFilter> bean = new FilterRegistrationBean<>(new CorsFilter(source));

        // A mágica acontece aqui: Prioridade máxima.
        // Ele intercepta a requisição antes de tudo e garante os cabeçalhos na saída,
        // mesmo que o Controller ou o Security lancem exceções.
        bean.setOrder(Ordered.HIGHEST_PRECEDENCE);

        return bean;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}

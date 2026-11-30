package com.nexo.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;

/**
 * Impede que uma senha provisória dê acesso normal à API. O redirecionamento do
 * Angular é apenas orientação de interface; esta é a barreira de segurança real.
 */
public class TrocaSenhaObrigatoriaFilter extends OncePerRequestFilter {

    private final ObjectMapper mapper;

    public TrocaSenhaObrigatoriaFilter(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        Object principal = SecurityContextHolder.getContext().getAuthentication() != null
                ? SecurityContextHolder.getContext().getAuthentication().getPrincipal()
                : null;
        if (principal instanceof UsuarioAutenticado usuario
                && usuario.precisaTrocarSenha()
                && request.getRequestURI().startsWith("/api/")
                && !permitidoDuranteTroca(request)) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            mapper.writeValue(response.getWriter(), Map.of(
                    "timestamp", Instant.now().toString(),
                    "status", 403,
                    "error", "TROCA_SENHA_OBRIGATORIA",
                    "message", "Defina uma senha nova antes de continuar."));
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean permitidoDuranteTroca(HttpServletRequest request) {
        String metodo = request.getMethod();
        String caminho = request.getRequestURI();
        return ("POST".equals(metodo) && "/api/usuarios/me/senha".equals(caminho))
                || ("POST".equals(metodo) && "/api/auth/logout".equals(caminho))
                || ("POST".equals(metodo) && "/api/auth/refresh".equals(caminho))
                || ("GET".equals(metodo) && "/api/auth/me".equals(caminho));
    }
}

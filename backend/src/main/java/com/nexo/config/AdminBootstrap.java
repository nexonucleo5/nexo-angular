package com.nexo.config;

import com.nexo.domain.Role;
import com.nexo.domain.Usuario;
import com.nexo.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Cria a primeira conta administrativa sem credencial fixa no código. */
@Configuration
public class AdminBootstrap {

    @Bean
    @Order(3)
    CommandLineRunner criarPrimeiroAdmin(UsuarioRepository usuarios, PasswordEncoder encoder,
                                         @Value("${nexo.bootstrap.admin-login:}") String login,
                                         @Value("${nexo.bootstrap.admin-password:}") String senha) {
        return args -> {
            if (usuarios.count() > 0 || login == null || login.isBlank()) return;
            if (senha == null || senha.length() < 12) {
                throw new IllegalStateException(
                        "NEXO_BOOTSTRAP_ADMIN_PASSWORD precisa ter ao menos 12 caracteres.");
            }
            Usuario admin = new Usuario();
            admin.setLogin(login.trim().toLowerCase(java.util.Locale.ROOT));
            admin.setSenhaHash(encoder.encode(senha));
            admin.setNome("Administrador inicial");
            admin.setCargo("Administração do sistema");
            admin.setRole(Role.ADMIN);
            admin.setAtivo(true);
            admin.setPrecisaTrocarSenha(true);
            usuarios.save(admin);
        };
    }
}

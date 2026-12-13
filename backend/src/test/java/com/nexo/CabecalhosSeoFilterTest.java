package com.nexo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = "spring.datasource.url=jdbc:h2:mem:teste-seo;MODE=PostgreSQL;DB_CLOSE_DELAY=-1")
class CabecalhosSeoFilterTest extends TesteApiBase {

    @Test
    @DisplayName("Host de produção: HSTS e sem X-Robots-Tag; /api/saude segue respondendo")
    void producao() throws Exception {
        mvc.perform(get("/api/saude").header("Host", "www.nexo-gestao-escolar.com.br"))
                .andExpect(status().isOk())
                .andExpect(header().string("Strict-Transport-Security", "max-age=31536000"))
                .andExpect(header().doesNotExist("X-Robots-Tag"));
    }

    @Test
    @DisplayName("Host de demo ou IP: noindex e sem HSTS, inclusive no fallback do SPA")
    void demo() throws Exception {
        for (String host : new String[] {"ec2-1-2-3-4.compute.amazonaws.com", "10.0.0.5:8081", "localhost"}) {
            mvc.perform(get("/api/saude").header("Host", host))
                    .andExpect(status().isOk())
                    .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"))
                    .andExpect(header().doesNotExist("Strict-Transport-Security"));
        }
        mvc.perform(get("/login").header("Host", "10.0.0.5"))
                .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
    }
}

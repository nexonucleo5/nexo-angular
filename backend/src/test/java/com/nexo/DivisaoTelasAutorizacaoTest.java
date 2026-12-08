package com.nexo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Segunda barreira das telas separadas (spec nexo-divisao-telas): o Backend recusa o
 * perfil errado mesmo que alguém abra o endereço da API direto, sem passar pela rota.
 */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-divisao-telas;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true"
})
class DivisaoTelasAutorizacaoTest extends TesteApiBase {

    @Test
    @DisplayName("desafios do catálogo: aluno e professor levam 403; diretor e admin passam")
    void catalogoDeDesafios() throws Exception {
        for (String perfil : new String[]{"aluno", "professor"}) {
            String token = bearer(perfil);
            mvc.perform(get("/api/admin/catalogo/desafios").header(HttpHeaders.AUTHORIZATION, token))
                    .andExpect(status().isForbidden());
            mvc.perform(patch("/api/admin/catalogo/desafios/1/publicado")
                            .header(HttpHeaders.AUTHORIZATION, token)
                            .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":false}"))
                    .andExpect(status().isForbidden());
        }
        for (String perfil : new String[]{"diretor", "admin"}) {
            mvc.perform(get("/api/admin/catalogo/desafios").header(HttpHeaders.AUTHORIZATION, bearer(perfil)))
                    .andExpect(status().isOk());
        }
    }

    @Test
    @DisplayName("endpoints do diretor: aluno, professor e admin levam 403; diretor passa")
    void alertasDoDiretor() throws Exception {
        String[] rotas = {"/api/diretor/dashboard", "/api/evasao/risco", "/api/monitoramento/professores"};
        for (String perfil : new String[]{"aluno", "professor", "admin"}) {
            String token = bearer(perfil);
            for (String rota : rotas) {
                mvc.perform(get(rota).header(HttpHeaders.AUTHORIZATION, token))
                        .andExpect(status().isForbidden());
            }
        }
        for (String rota : rotas) {
            mvc.perform(get(rota).header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                    .andExpect(status().isOk());
        }
    }

    @Test
    @DisplayName("fila de correção: aluno e admin levam 403; professor passa")
    void filaDeCorrecao() throws Exception {
        for (String perfil : new String[]{"aluno", "admin"}) {
            mvc.perform(get("/api/avaliacoes/fila-correcao").header(HttpHeaders.AUTHORIZATION, bearer(perfil)))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(get("/api/avaliacoes/fila-correcao").header(HttpHeaders.AUTHORIZATION, bearer("professor")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("matérias do aluno: professor, diretor e admin levam 403; aluno passa")
    void materiasDoAluno() throws Exception {
        for (String perfil : new String[]{"professor", "diretor", "admin"}) {
            mvc.perform(get("/api/aluno/materias").header(HttpHeaders.AUTHORIZATION, bearer(perfil)))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(get("/api/aluno/materias").header(HttpHeaders.AUTHORIZATION, bearer("aluno")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("inscrições: aluno e professor levam 403 na lista e no detalhe; diretor e admin passam na lista")
    void inscricoes() throws Exception {
        for (String perfil : new String[]{"aluno", "professor"}) {
            String token = bearer(perfil);
            mvc.perform(get("/api/inscricoes").header(HttpHeaders.AUTHORIZATION, token))
                    .andExpect(status().isForbidden());
            mvc.perform(get("/api/inscricoes/1").header(HttpHeaders.AUTHORIZATION, token))
                    .andExpect(status().isForbidden());
        }
        for (String perfil : new String[]{"diretor", "admin"}) {
            mvc.perform(get("/api/inscricoes").header(HttpHeaders.AUTHORIZATION, bearer(perfil)))
                    .andExpect(status().isOk());
        }
    }

    @Test
    @DisplayName("diário de classe: conteúdo só para professor; chamada fechada ao aluno")
    void diarioDeClasse() throws Exception {
        String conteudo = "{\"titulo\":\"t\",\"descricao\":\"d\",\"observacoes\":\"\",\"data\":\"2026-12-01\"}";
        for (String perfil : new String[]{"diretor", "aluno", "admin"}) {
            mvc.perform(post("/api/turmas/1/conteudos").header(HttpHeaders.AUTHORIZATION, bearer(perfil))
                            .contentType(MediaType.APPLICATION_JSON).content(conteudo))
                    .andExpect(status().isForbidden());
        }
        String aluno = bearer("aluno");
        mvc.perform(get("/api/turmas/1/frequencia").header(HttpHeaders.AUTHORIZATION, aluno))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/turmas/1/frequencia").header(HttpHeaders.AUTHORIZATION, aluno)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"data\":\"2026-12-01\",\"presencas\":[]}"))
                .andExpect(status().isForbidden());
    }
}

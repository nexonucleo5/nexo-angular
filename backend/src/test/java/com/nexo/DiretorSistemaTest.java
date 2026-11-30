package com.nexo;

import com.fasterxml.jackson.databind.JsonNode;
import com.nexo.domain.Aluno;
import com.nexo.repository.AlunoRepository;
import com.nexo.repository.TurmaRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-diretor-f29;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true"
})
class DiretorSistemaTest extends TesteApiBase {

    @Autowired AlunoRepository alunos;
    @Autowired TurmaRepository turmas;

    @Test
    @DisplayName("dashboard do diretor entrega o snapshot consolidado")
    void dashboardConsolidado() throws Exception {
        JsonNode resposta = json.readTree(mvc.perform(get("/api/diretor/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());

        assertThat(resposta.has("desempenho")).isTrue();
        assertThat(resposta.get("alunos").isArray()).isTrue();
        assertThat(resposta.get("professores").isArray()).isTrue();
        assertThat(resposta.has("cadastrosPendentes")).isTrue();
    }

    @Test
    @DisplayName("aluno sem histórico não nasce classificado como alto risco")
    void alunoSemHistoricoFicaSemDados() throws Exception {
        Aluno novo = new Aluno();
        novo.setNome("Aluno sem histórico F29");
        novo.setTurma(turmas.findAll().get(0));
        novo = alunos.save(novo);

        JsonNode lista = json.readTree(mvc.perform(get("/api/evasao/risco")
                        .param("busca", "Aluno sem histórico F29")
                        .header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());

        assertThat(lista.size()).isEqualTo(1);
        assertThat(lista.get(0).get("alunoId").asLong()).isEqualTo(novo.getId());
        assertThat(lista.get(0).get("risco").asText()).isEqualTo("SEM_DADOS");
        assertThat(lista.get(0).has("matricula")).isFalse();
    }

    @Test
    @DisplayName("diretor registra uma intervenção pedagógica")
    void registraIntervencao() throws Exception {
        JsonNode lista = json.readTree(mvc.perform(get("/api/evasao/risco")
                        .header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        JsonNode aluno = lista.get(0);
        int antes = aluno.get("intervencoes").asInt();

        JsonNode resposta = json.readTree(mvc.perform(post("/api/evasao/alunos/"
                                + aluno.get("alunoId").asLong() + "/intervencoes")
                        .header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());

        assertThat(resposta.get("intervencoes").asInt()).isEqualTo(antes + 1);
        assertThat(resposta.get("ultimaIntervencaoEm").asText()).isNotBlank();
    }

    @Test
    @DisplayName("perfil sem papel de diretor não acessa a gestão institucional")
    void bloqueiaOutroPerfil() throws Exception {
        mvc.perform(get("/api/diretor/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer("aluno")))
                .andExpect(status().isForbidden());
    }
}

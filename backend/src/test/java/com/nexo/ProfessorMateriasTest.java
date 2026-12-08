package com.nexo;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** O diretor troca as matérias de um professor já cadastrado, sem recadastrar. */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-professor-materias;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true"
})
class ProfessorMateriasTest extends TesteApiBase {

    private JsonNode ler(String rota, String bearer) throws Exception {
        return json.readTree(mvc.perform(get(rota).header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private long professorRoberto(String diretor) throws Exception {
        for (JsonNode p : ler("/api/professores", diretor)) {
            if ("Prof. Roberto Alves".equals(p.get("nome").asText())) return p.get("id").asLong();
        }
        throw new AssertionError("o seed precisa do Prof. Roberto Alves");
    }

    private List<Long> idsDasMaterias(String diretor, String... nomes) throws Exception {
        List<Long> ids = new ArrayList<>();
        for (String nome : nomes) {
            for (JsonNode m : ler("/api/materias", diretor)) {
                if (nome.equals(m.get("nome").asText())) ids.add(m.get("id").asLong());
            }
        }
        assertThat(ids).hasSize(nomes.length);
        return ids;
    }

    @Test
    @DisplayName("diretor adiciona uma matéria e o professor passa a publicar nela")
    void adicionaMateria() throws Exception {
        String diretor = bearer("diretor");
        long id = professorRoberto(diretor);
        List<Long> novas = idsDasMaterias(diretor, "História", "Geografia");

        JsonNode resposta = json.readTree(mvc.perform(put("/api/professores/" + id + "/materias")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"materiaIds\":" + novas + "}")
                        .header(HttpHeaders.AUTHORIZATION, diretor))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        assertThat(resposta.get("materiaIds").size()).isEqualTo(2);

        List<String> doProfessor = new ArrayList<>();
        ler("/api/professores/me/conteudos/materias", bearer("professor"))
                .forEach(m -> doProfessor.add(m.get("nome").asText()));
        assertThat(doProfessor).containsExactlyInAnyOrder("História", "Geografia");
    }

    @Test
    @DisplayName("edição respeita o teto de 3 matérias e exige ao menos uma")
    void respeitaLimites() throws Exception {
        String diretor = bearer("diretor");
        long id = professorRoberto(diretor);
        List<Long> quatro = idsDasMaterias(diretor, "História", "Geografia", "Matemática", "Artes");

        mvc.perform(put("/api/professores/" + id + "/materias").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"materiaIds\":" + quatro + "}").header(HttpHeaders.AUTHORIZATION, diretor))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/professores/" + id + "/materias").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"materiaIds\":[]}").header(HttpHeaders.AUTHORIZATION, diretor))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("professor e aluno não editam matérias de ninguém")
    void outrosPerfisBarrados() throws Exception {
        String diretor = bearer("diretor");
        long id = professorRoberto(diretor);
        List<Long> todas = idsDasMaterias(diretor, "História", "Matemática");
        for (String perfil : new String[]{"professor", "aluno"}) {
            mvc.perform(put("/api/professores/" + id + "/materias").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"materiaIds\":" + todas + "}").header(HttpHeaders.AUTHORIZATION, bearer(perfil)))
                    .andExpect(status().isForbidden());
        }
    }
}

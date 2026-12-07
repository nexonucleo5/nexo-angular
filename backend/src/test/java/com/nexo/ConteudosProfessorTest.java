package com.nexo;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Professor publica conteúdo da própria matéria sem passar por aprovação. */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-conteudo-professor;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true"
})
class ConteudosProfessorTest extends TesteApiBase {

    private static final String BASE = "/api/professores/me/conteudos";

    private JsonNode ler(String rota, String bearer) throws Exception {
        return json.readTree(mvc.perform(get(rota).header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private long materiaDe(String bearer, String nome) throws Exception {
        for (JsonNode m : ler(BASE + "/materias", bearer)) {
            if (nome.equals(m.get("nome").asText())) return m.get("id").asLong();
        }
        throw new AssertionError("o professor do seed deveria lecionar " + nome);
    }

    private String corpo(long materiaId, String titulo) {
        return "{\"materiaId\":" + materiaId + ",\"titulo\":\"" + titulo
                + "\",\"resumo\":\"Resumo curto\",\"texto\":\"Texto do conteúdo publicado pelo professor.\","
                + "\"exemplo\":\"Um exemplo\"}";
    }

    @Test
    @DisplayName("professor lista só as matérias que leciona")
    void listaApenasMateriasDele() throws Exception {
        JsonNode materias = ler(BASE + "/materias", bearer("professor"));
        assertThat(materias.size()).isGreaterThan(0);
        for (JsonNode m : materias) assertThat(m.get("nome").asText()).isEqualTo("História");
    }

    @Test
    @DisplayName("conteúdo criado pelo professor entra no ar na hora, sem aprovação")
    void publicaDireto() throws Exception {
        String professor = bearer("professor");
        String aluno = bearer("aluno");
        long historia = materiaDe(professor, "História");

        JsonNode criado = json.readTree(mvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(historia, "Revolução Industrial"))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString());

        assertThat(criado.get("publicado").asBoolean()).as("nasce publicado").isTrue();
        assertThat(criado.get("minutos").asInt()).isGreaterThanOrEqualTo(1);

        boolean alunoVe = false;
        for (JsonNode c : ler("/api/materias/" + historia + "/conteudos", aluno)) {
            if ("Revolução Industrial".equals(c.get("titulo").asText())) alunoVe = true;
        }
        assertThat(alunoVe).as("o aluno da etapa já enxerga o conteúdo novo").isTrue();
    }

    @Test
    @DisplayName("professor edita, despublica e republica o próprio conteúdo")
    void editaEAlternaPublicacao() throws Exception {
        String professor = bearer("professor");
        String aluno = bearer("aluno");
        long historia = materiaDe(professor, "História");

        long id = json.readTree(mvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(historia, "Rascunho de aula"))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();

        JsonNode editado = json.readTree(mvc.perform(put(BASE + "/" + id).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(historia, "Aula revisada"))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        assertThat(editado.get("titulo").asText()).isEqualTo("Aula revisada");

        mvc.perform(patch(BASE + "/" + id + "/publicado").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"publicado\":false}").header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isOk());
        for (JsonNode c : ler("/api/materias/" + historia + "/conteudos", aluno)) {
            assertThat(c.get("titulo").asText()).isNotEqualTo("Aula revisada");
        }

        mvc.perform(patch(BASE + "/" + id + "/publicado").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"publicado\":true}").header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("professor não publica em matéria que não leciona")
    void recusaMateriaAlheia() throws Exception {
        String professor = bearer("professor");
        long alheia = -1;
        for (JsonNode m : ler("/api/admin/catalogo", bearer("admin"))) {
            if ("Matemática".equals(m.get("nome").asText())) alheia = m.get("id").asLong();
        }
        assertThat(alheia).isGreaterThan(0);

        mvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(alheia, "Invasão"))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isForbidden());

        mvc.perform(get(BASE).param("materiaId", String.valueOf(alheia))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("professor não edita conteúdo de matéria alheia")
    void recusaEdicaoAlheia() throws Exception {
        String professor = bearer("professor");
        long alheia = -1;
        for (JsonNode m : ler("/api/admin/catalogo", bearer("admin"))) {
            if (m.get("conteudos").asInt() > 0 && !"História".equals(m.get("nome").asText())) {
                alheia = m.get("id").asLong();
                break;
            }
        }
        long conteudoAlheio = ler("/api/admin/catalogo/materias/" + alheia + "/conteudos", bearer("admin"))
                .get(0).get("id").asLong();

        mvc.perform(put(BASE + "/" + conteudoAlheio).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(alheia, "Sequestro"))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isForbidden());
        mvc.perform(patch(BASE + "/" + conteudoAlheio + "/publicado").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"publicado\":false}").header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("título e texto são obrigatórios e têm teto")
    void validaCampos() throws Exception {
        String professor = bearer("professor");
        long historia = materiaDe(professor, "História");

        mvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"materiaId\":" + historia + ",\"titulo\":\" \",\"texto\":\"\"}")
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isBadRequest());

        mvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"materiaId\":" + historia + ",\"titulo\":\"Longo\",\"texto\":\""
                                + "a".repeat(4001) + "\"}")
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("aluno e diretor não usam o endpoint de publicação do professor")
    void outrosPerfisBarrados() throws Exception {
        mvc.perform(get(BASE + "/materias").header(HttpHeaders.AUTHORIZATION, bearer("aluno")))
                .andExpect(status().isForbidden());
        mvc.perform(get(BASE + "/materias").header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("administrador ainda consegue despublicar conteúdo do professor")
    void adminMantemDespublicar() throws Exception {
        String professor = bearer("professor");
        long historia = materiaDe(professor, "História");
        long id = json.readTree(mvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(historia, "Conteúdo a moderar"))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();

        mvc.perform(patch("/api/admin/catalogo/conteudos/" + id + "/publicado")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":false}")
                        .header(HttpHeaders.AUTHORIZATION, bearer("admin")))
                .andExpect(status().isOk());
    }
}

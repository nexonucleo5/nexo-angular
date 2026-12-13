package com.nexo.upload;

import java.util.UUID;

/** Nome de exibição seguro e chave de armazenamento aleatória. Funções puras. */
public final class NomeDeArquivo {

    static final int MAXIMO = 200;

    private NomeDeArquivo() {}

    /**
     * Nome para mostrar e baixar: sem caminho (alguns navegadores mandam
     * {@code C:\fakepath\x}), sem caracteres de controle, aspas, {@code <} e {@code >},
     * com até 200 caracteres e terminado na extensão do tipo real.
     */
    public static String sanitizar(String original, TipoReal tipo) {
        String base = semExtensao(limpar(original));
        String sufixo = "." + tipo.extensao();
        if (base.length() > MAXIMO - sufixo.length()) base = base.substring(0, MAXIMO - sufixo.length());
        base = base.replaceAll("[.\\s]+$", "");
        if (base.isEmpty()) base = "arquivo";
        return base + sufixo;
    }

    /** Como {@link #sanitizar}, para nome de dado legado cujo tipo real não se conhece: mantém a extensão. */
    public static String sanitizarSemTipo(String original) {
        String nome = limpar(original);
        if (nome.length() > MAXIMO) nome = nome.substring(nome.length() - MAXIMO);
        nome = nome.trim();
        return nome.isEmpty() ? "arquivo" : nome;
    }

    /** UUID aleatório em hexadecimal (32 caracteres), sem relação com o nome enviado. */
    public static String novaChave() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    private static String limpar(String original) {
        String nome = original == null ? "" : original.replace('\\', '/');
        nome = nome.substring(nome.lastIndexOf('/') + 1);
        nome = nome.replaceAll("[\\p{C}\"<>]", "");
        while (nome.contains("..")) nome = nome.replace("..", ".");
        return nome.trim();
    }

    private static String semExtensao(String nome) {
        int ponto = nome.lastIndexOf('.');
        // Só remove o que parece extensão (até 5 letras/dígitos); "v1.2 final" não perde nada.
        if (ponto > 0 && nome.length() - ponto - 1 <= 5 && nome.substring(ponto + 1).matches("[A-Za-z0-9]+")) {
            return nome.substring(0, ponto);
        }
        return nome;
    }
}

package com.nexo.upload;

/** Resultado de uma validação: o tipo real, os bytes prontos para gravar e o nome seguro. */
public record ArquivoValidado(TipoReal tipo, byte[] bytes, String nomeExibicao) {}

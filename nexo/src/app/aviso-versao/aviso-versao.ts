import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ServicoDeAtualizacaoService } from '../core/atualizacao.service';

/** Faixa fixa "nova versão disponível" (ou falha de atualização), no layout raiz. */
@Component({
  selector: 'app-aviso-versao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso-versao.html',
  styleUrl: './aviso-versao.scss',
})
export class AvisoVersao {
  protected readonly atualizacao = inject(ServicoDeAtualizacaoService);
}

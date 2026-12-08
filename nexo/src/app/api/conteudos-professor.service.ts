import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ConteudoProfessorDTO,
  ConteudoProfessorRequest,
  MateriaDoProfessorDTO,
} from '../core/api.models';

/** Conteúdo de matéria publicado pelo próprio professor, sem etapa de aprovação. */
@Injectable({ providedIn: 'root' })
export class ConteudosProfessorService {
  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/professores/me/conteudos`;

  materias(): Observable<MateriaDoProfessorDTO[]> {
    return this.http.get<MateriaDoProfessorDTO[]>(`${this.api}/materias`);
  }

  listar(materiaId: number): Observable<ConteudoProfessorDTO[]> {
    const params = new HttpParams().set('materiaId', materiaId);
    return this.http.get<ConteudoProfessorDTO[]>(this.api, { params });
  }

  criar(dados: ConteudoProfessorRequest): Observable<ConteudoProfessorDTO> {
    return this.http.post<ConteudoProfessorDTO>(this.api, dados);
  }

  editar(id: number, dados: ConteudoProfessorRequest): Observable<ConteudoProfessorDTO> {
    return this.http.put<ConteudoProfessorDTO>(`${this.api}/${id}`, dados);
  }

  publicar(id: number, publicado: boolean): Observable<ConteudoProfessorDTO> {
    return this.http.patch<ConteudoProfessorDTO>(`${this.api}/${id}/publicado`, { publicado });
  }
}

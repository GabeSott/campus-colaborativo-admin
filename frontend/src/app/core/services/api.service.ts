import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  list<T>(resource: string): Observable<T[]> {
    return this.page<T>(resource, 0, 100).pipe(map(response => response.content));
  }
  page<T>(resource: string, page = 0, size = 20): Observable<PageResponse<T>> {
    return this.http.get<PageResponse<T>>(`${this.baseUrl}/${resource}`, { params: { page, size } });
  }
  get<T>(resource: string, id: string): Observable<T> { return this.http.get<T>(`${this.baseUrl}/${resource}/${id}`); }
  post<T>(resource: string, body: unknown): Observable<T> { return this.http.post<T>(`${this.baseUrl}/${resource}`, body); }
  put<T>(resource: string, id: string, body: unknown): Observable<T> { return this.http.put<T>(`${this.baseUrl}/${resource}/${id}`, body); }
  delete(resource: string, id: string): Observable<void> { return this.http.delete<void>(`${this.baseUrl}/${resource}/${id}`); }
  url(path: string): string { return `${this.baseUrl}/${path}`; }
}

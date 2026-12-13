import { UntypedFormGroup, Validators } from '@angular/forms';
import { map, Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CrudResource, EntityRow } from './crud.models';

export interface MfaSetup { key: string; uri: string; }

export interface CrudBehavior {
  canModify(row: EntityRow): boolean;
  canResetMfa(row: EntityRow): boolean;
  configureForm(form: UntypedFormGroup, creating: boolean): void;
  prepareBody(body: Record<string, unknown>): Record<string, unknown>;
  setupFromResponse(response: EntityRow): MfaSetup | null;
  resetMfa(api: ApiService, row: EntityRow): Observable<MfaSetup> | null;
}

class DefaultCrudBehavior implements CrudBehavior {
  canModify(_row: EntityRow): boolean { return true; }
  canResetMfa(_row: EntityRow): boolean { return false; }
  configureForm(_form: UntypedFormGroup, _creating: boolean): void {}
  prepareBody(body: Record<string, unknown>): Record<string, unknown> { return body; }
  setupFromResponse(_response: EntityRow): MfaSetup | null { return null; }
  resetMfa(_api: ApiService, _row: EntityRow): Observable<MfaSetup> | null { return null; }
}

class UserCrudBehavior extends DefaultCrudBehavior {
  override canModify(row: EntityRow): boolean { return row['bootstrapAdmin'] !== true; }
  override canResetMfa(row: EntityRow): boolean { return this.canModify(row); }

  override configureForm(form: UntypedFormGroup, creating: boolean): void {
    const password = form.get('password');
    if (!password) return;
    const validators = [Validators.minLength(12), Validators.maxLength(72)];
    if (creating) validators.push(Validators.required);
    password.setValidators(validators);
    password.updateValueAndValidity();
  }

  override prepareBody(body: Record<string, unknown>): Record<string, unknown> {
    if (!body['password']) delete body['password'];
    return body;
  }

  override setupFromResponse(response: EntityRow): MfaSetup | null {
    const key = response['mfaSetupKey'];
    const uri = response['mfaOtpAuthUri'];
    return typeof key === 'string' && typeof uri === 'string' ? { key, uri } : null;
  }

  override resetMfa(api: ApiService, row: EntityRow): Observable<MfaSetup> {
    return api.post<{ setupKey: string; otpAuthUri: string }>(`users/${row.id}/mfa/reset`, {}).pipe(
      map(setup => ({ key: setup.setupKey, uri: setup.otpAuthUri }))
    );
  }
}

const standard = new DefaultCrudBehavior();
const users = new UserCrudBehavior();

export const CRUD_BEHAVIORS: Record<CrudResource, CrudBehavior> = {
  departments: standard,
  locations: standard,
  situations: standard,
  users
};

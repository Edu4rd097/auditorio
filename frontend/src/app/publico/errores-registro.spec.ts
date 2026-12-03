import { FormControl } from '@angular/forms';
import { telefonoValido } from './errores-registro';

describe('telefonoValido', () => {
  const validar = (valor: string) => telefonoValido()(new FormControl(valor));

  it.each([
    '8112345678',
    '81 1234-5678',
    '+52 81 1234 5678',
    '528112345678',
    '+1 (555) 123-4567',
    '15551234567',
    '0034 600 123 456',
    '+44 20 7946 0958',
    '+86 138 0013 8000',
    '+683 4002',
    '+123456789012345',
  ])('acepta %s', (valor) => {
    expect(validar(valor)).toBeNull();
  });

  it.each([
    '+1234567890123456',
    '+683 400',
    '+0 555 123 4567',
    '812345678',
    '12345',
    'abc',
    '+52 81 1234 5678 ext 3',
  ])('rechaza %s', (valor) => {
    expect(validar(valor)).toEqual({ telefono: true });
  });

  it('vacío es obligatorio', () => {
    expect(validar('  ')).toEqual({ required: true });
  });
});

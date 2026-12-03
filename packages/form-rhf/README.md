# form-rhf

Generic React Hook Form components shared across EM App frontends.

The package is non-buildable and consumed directly from source, matching
`@em-app/ui`. It provides:

- `GenericForm` with a Zod resolver and typed input/output values.
- Typed RHF wrappers around the `@em-app/ui` controls: `InputRHF`,
  `PasswordInputRHF`, `NativeSelectRHF`, `SelectRHF`, `AutocompleteRHF`,
  `ComboboxRHF`, `CheckboxRHF`, `SwitchRHF`, `RadioRHF`, and `RadioRHFItem`.
- `FormButtonsSection` for form actions.
- `useSafeFormContext` to access the surrounding form safely.

All labels and messages are supplied through props. The package never imports an
application translation layer.

## Usage

```tsx
import { FormButtonsSection, GenericForm, InputRHF } from '@em-app/form-rhf';

<GenericForm
  schema={schema}
  defaultValues={{ email: '' }}
  onSubmit={handleSubmit}
>
  <InputRHF name="email" label="Email" type="email" />
  <FormButtonsSection cancelVisible={false} submitLabel="Save" />
</GenericForm>;
```

## Running unit tests

Run `nx test form-rhf` to execute the unit tests via
[Vitest](https://vitest.dev/).

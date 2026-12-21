import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MiningSessionCreateModal from './MiningSessionCreateModal';
import styles from './mining-session-form.module.scss';

/** Supply browser resize observation for Radix controls in JSDOM. */
class TestResizeObserver {
  /** JSDOM has no layout to observe. */
  observe(): void {
    /* JSDOM does not calculate layout. */
  }
  /** Release a synthetic observation. */
  unobserve(): void {
    /* JSDOM does not calculate layout. */
  }
  /** Release all synthetic observations. */
  disconnect(): void {
    /* No synthetic observer to disconnect. */
  }
}
vi.stubGlobal('ResizeObserver', TestResizeObserver);
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
  configurable: true,
  value: vi.fn(),
});

/** Return the closest matching ancestor, failing the test when none exists. */
function requiredAncestor(element: HTMLElement, selector: string): HTMLElement {
  const ancestor = element.closest<HTMLElement>(selector);
  if (!ancestor) {
    throw new Error(`Expected ${selector} ancestor for ${element.outerHTML}`);
  }
  return ancestor;
}

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  createZone: vi.fn(),
  zones: [] as { id: string; name: string }[],
  current: {
    data: null as null | { id: string },
    isPending: false,
    isError: false,
  },
}));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  getGetApiV1MiningCurrentQueryKey: () => ['/api/v1/mining/current'],
  useGetApiV1MiningCurrent: () => mocks.current,
  usePostApiV1MiningCreate: () => ({
    mutateAsync: mocks.create,
    reset: vi.fn(),
    isPending: false,
    error: null,
  }),
  useGetApiV1Planet: () => ({
    data: [
      { id: 'planet', name: 'Calypso' },
      { id: 'arkadia', name: 'Arkadia' },
    ],
  }),
  useGetApiV1PlanetPlanetIdZone: (planetId: string) => ({
    data: planetId === 'planet' ? mocks.zones : [],
  }),
  getGetApiV1PlanetPlanetIdZoneQueryKey: (planetId: string) => [
    'zones',
    planetId,
  ],
  getGetApiV1PlanetPlanetIdZoneQueryOptions: (planetId: string) => ({
    queryKey: ['zones', planetId],
    queryFn: async () => (planetId === 'planet' ? mocks.zones : []),
  }),
  usePostApiV1PlanetPlanetIdZone: () => ({ mutateAsync: mocks.createZone }),
}));
vi.mock('@/shared/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/hooks')>()),
  useMiningEquipment: () => ({
    isPending: false,
    isError: false,
    equipment: {
      finders: [
        {
          id: 'finder',
          name: 'Finder (L)',
          imgId: null,
          economy: { decay: '0.1' },
          details: { ammoBurn: 10, isLimited: true, depth: '250' },
        },
        {
          id: 'unlimited',
          name: 'Unlimited finder',
          imgId: null,
          economy: { decay: '0.00220' },
          details: { ammoBurn: 10, isLimited: false, depth: '350.123' },
        },
      ],
      excavators: [
        {
          id: 'excavator',
          name: 'Excavator',
          imgId: null,
          economy: { decay: '1' },
          details: { isLimited: false },
        },
        {
          id: 'limited-excavator',
          name: 'Excavator (L)',
          imgId: null,
          economy: { decay: '2' },
          details: { isLimited: true },
        },
      ],
      amplifiers: [1, 2].map((id) => ({
        id: `amp${id}`,
        name: `Amp ${id}`,
        imgId: null,
        economy: { decay: '2' },
        details: { isLimited: true },
      })),
      enhancers: [
        {
          id: 'enhancer',
          name: 'T1 Mining Finder Depth Enhancer',
          imgId: null,
          economy: { tt: '0.8' },
          details: { tool: 'FINDER', socket: 1, type: 'DEPTH', bonus: '7.43' },
        },
        {
          id: 'depth2',
          name: 'T2 Mining Finder Depth Enhancer',
          details: { tool: 'FINDER', socket: 2, type: 'DEPTH', bonus: '5' },
        },
        {
          id: 'range2',
          name: 'T2 Mining Finder Range Enhancer',
          details: { tool: 'FINDER', socket: 2, type: 'RANGE', bonus: '1' },
        },
        {
          id: 'excavator-enhancer',
          name: 'T1 Mining Excavator Speed Enhancer',
          details: { tool: 'EXCAVATOR', socket: 1, type: 'SPEED', bonus: '10' },
        },
        {
          id: 'excavator-enhancer-4',
          name: 'T4 Mining Excavator Speed Enhancer',
          details: { tool: 'EXCAVATOR', socket: 4, type: 'SPEED', bonus: '10' },
        },
      ],
      enhancerStock: {
        enhancer: 5,
        depth2: 3,
        range2: 1,
        'excavator-enhancer': 2,
        'excavator-enhancer-4': 3,
      },
      lots: [
        { id: 'f4', item: { id: 'finder' }, tt: '10', tier: 4 },
        { id: 'f0', item: { id: 'finder' }, tt: '10', tier: 0 },
        { id: 'f6', item: { id: 'finder' }, tt: '10', tier: 6 },
        { id: 'fu', item: { id: 'unlimited' }, tt: '1', tier: 2 },
        { id: 'fu2', item: { id: 'unlimited' }, tt: '2.12340', tier: 3 },
        { id: 'e0', item: { id: 'excavator' }, tt: '0', tier: 0 },
        { id: 'e2', item: { id: 'excavator' }, tt: '3', tier: 2 },
        { id: 'e4', item: { id: 'limited-excavator' }, tt: '5', tier: 4 },
        { id: 'a1', item: { id: 'amp1' }, tt: '183', tier: 0 },
        { id: 'a2', item: { id: 'amp2' }, tt: '183', tier: 0 },
      ],
    },
  }),
}));

/** Display the active URL to verify modal closure and post-create navigation. */
function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

/** Mount the real modal/form with only network and stock sources replaced. */
function renderCreation() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={['/mining/create']}>
        <Routes>
          <Route path="/mining/create" element={<MiningSessionCreateModal />} />
          <Route path="*" element={<p>Mining</p>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Open the accessible tool picker and choose a specific lot. */
function selectTool(trigger: string, option: RegExp): void {
  fireEvent.keyDown(screen.getByRole('combobox', { name: trigger }), {
    key: 'ArrowDown',
  });
  fireEvent.click(
    within(screen.getByRole('listbox')).getByRole('option', { name: option }),
  );
}

describe('mining creation route', () => {
  const originalLanguage = document.documentElement.lang;
  afterEach(() => {
    document.documentElement.lang = originalLanguage;
  });
  beforeEach(() => {
    document.documentElement.lang = 'fr';
    mocks.current.data = null;
    mocks.create.mockReset().mockResolvedValue({ sessionId: 'created' });
    mocks.zones = [{ id: 'saved-zone', name: 'Port Atlantis' }];
    mocks.createZone.mockReset();
  });

  it('opens a modal, selects one amp model and submits lot IDs through the existing contract', async () => {
    renderCreation();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(/Coût estimé/).textContent).toMatch(
      /PED TT.*PED TTC/,
    );
    fireEvent.keyDown(
      screen.getByRole('combobox', { name: 'Sélectionner un finder' }),
      { key: 'ArrowDown' },
    );
    const options = within(screen.getByRole('listbox'));
    const finderOption = options.getByRole('option', {
      name: /^Finder \(L\) · T4 10,00$/,
    });
    expect(
      within(finderOption).getByText('10,00').previousElementSibling?.tagName,
    ).toBe('BR');
    expect(
      options.getByRole('option', { name: /^Unlimited finder · T3 2,1234$/ }),
    ).toBeTruthy();
    fireEvent.click(finderOption);
    selectTool('Sélectionner un excavateur', /Excavator · T0/);
    fireEvent.click(screen.getByRole('radio', { name: /Amp 1/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Amp 2/ }));
    expect(
      screen.getByRole('radio', { name: /Amp 1/ }).getAttribute('aria-checked'),
    ).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Créer la session' }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        data: {
          clics: 1,
          searchType: 'E',
          finder: ['f4'],
          excavators: ['e0'],
          sessionZone: null,
          finderAmplifiers: ['a2'],
          finderEnhancers: {},
          excavatorEnhancers: {},
        },
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe(
        '/mining/created/current',
      ),
    );
  });

  it('suggests saved zones for the selected planet and submits the existing zone ID', async () => {
    renderCreation();
    const zone = screen.getByRole<HTMLInputElement>('combobox', {
      name: 'Zone',
    });
    fireEvent.focus(zone);
    expect(
      within(screen.getByRole('listbox', { name: 'Zone' })).getByRole(
        'option',
        {
          name: 'Port Atlantis',
        },
      ),
    ).toBeTruthy();
    fireEvent.change(zone, { target: { value: 'Port Atlantis' } });

    const planet = screen.getByRole('combobox', { name: 'Planète' });
    fireEvent.change(planet, { target: { value: 'arkadia' } });
    expect(zone.value).toBe('');
    expect(
      within(screen.getByRole('listbox', { name: 'Zone' })).queryAllByRole(
        'option',
      ),
    ).toHaveLength(0);

    fireEvent.change(planet, { target: { value: 'planet' } });
    fireEvent.change(zone, { target: { value: 'Port Atlantis' } });
    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    selectTool('Sélectionner un excavateur', /Excavator · T0/);
    fireEvent.click(screen.getByRole('button', { name: 'Créer la session' }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ sessionZone: 'saved-zone' }),
      }),
    );
    expect(mocks.createZone).not.toHaveBeenCalled();
  });

  it('creates a typed zone before the session and reuses it if session creation must be retried', async () => {
    mocks.create.mockRejectedValueOnce(new Error('Session failed'));
    /** Simulate persisting the zone so the subsequent lookup can resolve its name. */
    mocks.createZone.mockImplementationOnce(async () => {
      const created = { id: 'new-zone', name: 'Cape Corinth' };
      mocks.zones = [...mocks.zones, created];
      return created;
    });
    renderCreation();
    fireEvent.change(screen.getByRole('combobox', { name: 'Zone' }), {
      target: { value: '  Cape Corinth  ' },
    });
    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    selectTool('Sélectionner un excavateur', /Excavator · T0/);

    const submit = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Créer la session',
    });
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.createZone).toHaveBeenCalledWith({
      planetId: 'planet',
      data: { name: 'Cape Corinth' },
    });
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ sessionZone: 'new-zone' }),
    });
    expect(mocks.createZone.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.create.mock.invocationCallOrder[0],
    );

    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
    expect(mocks.createZone).toHaveBeenCalledTimes(1);
  });

  it('submits both tool roles with shared excavator sockets up to the highest tier', async () => {
    renderCreation();
    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    fireEvent.change(screen.getByRole('combobox', { name: 'Socket 1' }), {
      target: { value: 'enhancer' },
    });
    const total = screen.getByText(/Coût estimé/).textContent;
    const excavation = within(
      requiredAncestor(
        screen.getByRole('heading', { name: 'Excavation' }),
        'section',
      ),
    );

    selectTool('Sélectionner un excavateur', /Excavator · T2/);
    expect(
      excavation.getByText('Decay à renseigner à la clôture'),
    ).toBeTruthy();
    expect(excavation.queryByRole('combobox', { name: 'Socket 3' })).toBeNull();

    const addLabel = 'Ajouter un excavateur';
    fireEvent.click(excavation.getByRole('button', { name: addLabel }));
    const options = within(screen.getByRole('listbox'));
    expect(options.getAllByRole('option')).toHaveLength(2);
    fireEvent.click(
      options.getByRole('option', { name: /Excavator \(L\) · T4/ }),
    );
    expect(
      excavation.getAllByRole('heading', { name: 'Enhancers' }),
    ).toHaveLength(1);
    expect(
      excavation.getAllByRole('combobox', { name: /^Socket [1-4]$/ }),
    ).toHaveLength(4);

    fireEvent.change(excavation.getByRole('combobox', { name: 'Socket 1' }), {
      target: { value: 'excavator-enhancer' },
    });
    fireEvent.change(excavation.getByRole('combobox', { name: 'Socket 4' }), {
      target: { value: 'excavator-enhancer-4' },
    });
    expect(
      excavation.getByText('Mining Excavator Speed Enhancer · 3'),
    ).toBeTruthy();
    fireEvent.click(
      excavation.getByRole('button', { name: 'Retirer Excavator (L) · T4' }),
    );
    expect(
      excavation.queryByText('Mining Excavator Speed Enhancer · 3'),
    ).toBeNull();
    expect(
      excavation.getByText('Mining Excavator Speed Enhancer · 2'),
    ).toBeTruthy();

    selectTool(addLabel, /Excavator \(L\) · T4/);
    const fourthSocket = excavation.getByRole<HTMLSelectElement>('combobox', {
      name: 'Socket 4',
    });
    expect(fourthSocket.value).toBe('');
    fireEvent.change(fourthSocket, {
      target: { value: 'excavator-enhancer-4' },
    });
    expect(screen.getByText(/Coût estimé/).textContent).toBe(total);

    fireEvent.click(screen.getByRole('button', { name: 'Créer la session' }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          excavators: ['e2', 'e4'],
          finderEnhancers: { s1: 'enhancer' },
          excavatorEnhancers: {
            s1: 'excavator-enhancer',
            s4: 'excavator-enhancer-4',
          },
        }),
      }),
    );
  });

  it('shows amplifier choices only while a finder is selected', async () => {
    renderCreation();
    const message =
      'Vous devez choisir un finder pour accéder au choix d’amplificateurs.';
    expect(screen.getByText(message)).toBeTruthy();
    expect(
      screen.queryByRole('radio', { name: 'Sans amplificateur' }),
    ).toBeNull();

    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    expect(screen.queryByText(message)).toBeNull();
    expect(screen.getByRole('radio', { name: /Amp 1/ })).toBeTruthy();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retirer Finder (L) · T4' }),
      );
    });
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /Amp 1/ })).toBeNull();
  });

  it('replaces the amplifier session cost only when requested clicks exceed capacity', async () => {
    renderCreation();
    selectTool('Sélectionner un finder', /Unlimited finder.*T2/);
    expect(screen.getByText('Profondeur : 350,12 m')).toBeTruthy();
    const clicks = screen.getByLabelText('Nombre de clics');
    fireEvent.click(screen.getByRole('radio', { name: /Amp 1/ }));
    const amplifier = within(
      requiredAncestor(screen.getByRole('radio', { name: /Amp 1/ }), 'label'),
    );
    await act(async () => {
      fireEvent.change(clicks, { target: { value: '91' } });
    });
    expect(amplifier.getByText('182.00 PED pour cette session')).toBeTruthy();

    await act(async () => {
      fireEvent.change(clicks, { target: { value: '92' } });
    });
    expect(amplifier.getByText('Quantité insuffisante')).toBeTruthy();
    expect(amplifier.queryByText(/PED pour cette session/)).toBeNull();

    await act(async () => {
      fireEvent.change(clicks, { target: { value: '91' } });
    });
    expect(amplifier.getByText('182.00 PED pour cette session')).toBeTruthy();
  });

  it('adds the selected depth percentages and highlights the adjusted finder depth', async () => {
    renderCreation();
    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    expect(screen.getByText('Profondeur : 250,00 m').className).toBe('');

    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Socket 1' }), {
        target: { value: 'enhancer' },
      });
    });
    expect(screen.getByText('Profondeur : 268,58 m').className).toBe(
      styles.enhancedDepth,
    );
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Socket 2' }), {
        target: { value: 'depth2' },
      });
    });
    expect(screen.getByText('Profondeur : 281,08 m')).toBeTruthy();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retirer l’enhancer du Socket 2' }),
      );
    });
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Socket 2' }), {
        target: { value: 'range2' },
      });
    });
    expect(screen.getByText('Profondeur : 268,58 m')).toBeTruthy();
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retirer l’enhancer du Socket 1' }),
      );
    });
    expect(screen.getByText('Profondeur : 250,00 m').className).toBe('');
  });

  it('replaces the socket picker on selection and clears enhancers on removal or tier changes', async () => {
    renderCreation();
    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '150' },
    });
    selectTool('Sélectionner un finder', /Finder \(L\).*T4.*10,00/);
    const socket = screen.getByRole<HTMLSelectElement>('combobox', {
      name: 'Socket 1',
    });
    const enhancerLabel = 'Mining Finder Depth Enhancer · 5';
    expect(
      within(socket).getByRole('option', { name: enhancerLabel }),
    ).toBeTruthy();
    fireEvent.change(socket, {
      target: { value: 'enhancer' },
    });
    expect(screen.getByText(enhancerLabel)).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Socket 1' })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Retirer l’enhancer du Socket 1' }),
    );
    const restoredSocket = screen.getByRole<HTMLSelectElement>('combobox', {
      name: 'Socket 1',
    });
    expect(restoredSocket.value).toBe('');
    fireEvent.change(restoredSocket, {
      target: { value: 'enhancer' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un finder compatible' }),
    );
    fireEvent.click(
      within(screen.getByRole('listbox')).getByRole('option', {
        name: /Finder \(L\).*T0/,
      }),
    );
    expect(screen.queryByText('Socket 1')).toBeNull();
    expect(screen.getAllByText('Profondeur : 250,00 m')).toHaveLength(2);
    selectTool('Sélectionner un excavateur', /Excavator · T0/);
    fireEvent.click(screen.getByRole('button', { name: 'Créer la session' }));
    await waitFor(() =>
      expect(mocks.create.mock.calls[0][0].data.finderEnhancers).toEqual({}),
    );
  });

  it('shows the finder capacity error only once after removing an added finder', async () => {
    renderCreation();
    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '150' },
    });
    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    const message = 'Le TT cumulé des finders L doit couvrir le decay prévu.';
    expect(screen.getAllByText(message)).toHaveLength(1);
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un finder compatible' }),
    );
    fireEvent.click(
      within(screen.getByRole('listbox')).getByRole('option', {
        name: /Finder \(L\).*T0/,
      }),
    );
    expect(screen.queryByText(message)).toBeNull();
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retirer Finder (L) · T0' }),
      );
    });
    await waitFor(() => expect(screen.getAllByText(message)).toHaveLength(1));
  });

  it('adds only same-model lots when needed and displays the allocated costs per lot', async () => {
    renderCreation();
    expect(
      screen.getByRole('heading', { name: 'Setup de recherche' }),
    ).toBeTruthy();
    selectTool('Sélectionner un finder', /Finder \(L\).*T4/);
    expect(screen.getByText('Finder (L) · T4')).toBeTruthy();
    expect(screen.getByText('Profondeur : 250,00 m')).toBeTruthy();
    expect(
      screen.queryByRole('combobox', { name: 'Sélectionner un finder' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un finder compatible' }),
    ).toBeNull();
    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '150' },
    });
    const addFinder = screen.getByRole('button', {
      name: 'Ajouter un finder compatible',
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(addFinder);
    const options = within(screen.getByRole('listbox'));
    expect(options.getAllByRole('option')).toHaveLength(2);
    expect(options.queryByRole('option', { name: /Unlimited/ })).toBeNull();
    fireEvent.click(options.getByRole('option', { name: /Finder \(L\).*T0/ }));
    expect(
      screen.queryByRole('combobox', { name: 'Ajouter un finder compatible' }),
    ).toBeNull();
    expect(screen.getByText('Decay · TT: 10,00 / TTC: 10,00')).toBeTruthy();
    expect(screen.getByText('Decay · TT: 5,00 / TTC: 5,00')).toBeTruthy();
    expect(screen.getByText('Munitions · 50,00')).toBeTruthy();
    expect(screen.getByText('Munitions · 25,00')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '250' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un finder compatible' }),
    );
    fireEvent.click(
      within(screen.getByRole('listbox')).getByRole('option', {
        name: /Finder \(L\).*T6/,
      }),
    );
    expect(
      screen.getAllByRole('button', { name: /Retirer Finder/ }),
    ).toHaveLength(3);
    expect(screen.getByText('Munitions · 25,00')).toBeTruthy();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retirer Finder (L) · T6' }),
      );
    });
    expect(screen.queryByText('Finder (L) · T6')).toBeNull();
    expect(screen.getByText('Finder (L) · T4')).toBeTruthy();
    expect(screen.getByText('Finder (L) · T0')).toBeTruthy();
    selectTool('Ajouter un finder compatible', /Finder \(L\).*T6/);

    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '100' },
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Retirer Finder (L) · T0' }),
      ).toBeNull(),
    );
    expect(screen.getByText('Finder (L) · T4')).toBeTruthy();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retirer Finder (L) · T4' }),
      );
    });
    expect(screen.queryByText('Finder (L) · T4')).toBeNull();
    selectTool('Sélectionner un finder', /Unlimited finder.*T2.*1,00/);
    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '1' },
    });
    expect(screen.getByText('Decay · TT: 0,0022 / TTC: 0,0022')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Nombre de clics'), {
      target: { value: '200' },
    });
    expect(
      screen.queryByRole('button', { name: 'Ajouter un finder compatible' }),
    ).toBeNull();
    expect(screen.getByText('Decay · TT: 0,44 / TTC: 0,44')).toBeTruthy();
    expect(screen.getByText('Munitions · 100,00')).toBeTruthy();
  });

  it('cancels to mining and refuses direct creation when a session is already open', () => {
    const view = renderCreation();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.getByTestId('location').textContent).toBe('/mining/sessions');
    view.unmount();
    mocks.current.data = { id: 'open' };
    renderCreation();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('location').textContent).toBe(
      '/mining/open/current',
    );
  });
});

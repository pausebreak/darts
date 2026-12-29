import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { GameSetup } from "./GameSetup";
import { useStore } from "../machine";
import { resetStores } from "../../__mocks__/zustand";
import { GameName, Mark, Multiple } from "../types";

afterEach(resetStores);

const addPlayers = (...names: string[]) => {
  const store = useStore.getState();
  names.forEach((name) => store.addPlayer({ name, darts: [] }));
};

const openGameAccordion = () => {
  act(() => {
    screen.getByText("Game").click();
  });
};

const pickGame = (label: RegExp) => {
  act(() => {
    screen.getByRole("button", { name: label }).click();
  });
};

const togglePointing = () => {
  act(() => {
    fireEvent.click(screen.getByLabelText(/pointing/i));
  });
};

const start = () => {
  act(() => {
    screen.getByRole("button", { name: /^start$/i }).click();
  });
};

test("Oh 1 defaults survive a reload without restarting the previous game", async () => {
  addPlayers("alice");
  const setup = render(<GameSetup />);
  openGameAccordion();
  pickGame(/^Oh 1/);
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "501" } });
  const [checkIn, checkOut] = screen.getAllByRole("combobox");
  fireEvent.change(checkIn, { target: { value: Multiple.Double } });
  fireEvent.change(checkOut, { target: { value: Multiple.Triple } });
  start();
  setup.unmount();
  useStore.getState().addThrowToCurrentPlayer([Mark.Twenty, Multiple.Double]);
  useStore.getState().setGame(null);

  const saved = localStorage.getItem("dart-game-state");
  resetStores();
  localStorage.setItem("dart-game-state", saved);
  await useStore.persist.rehydrate();
  expect(useStore.getState().game).toBeNull();
  expect(useStore.getState().players[0].darts).toEqual([]);
  render(<GameSetup />);
  expect(screen.queryByRole("button", { name: /^start$/i })).toBeNull();
  openGameAccordion();
  pickGame(/^Oh 1/);
  expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe("501");
  start();
  expect(useStore.getState().game).toMatchObject({ limit: 501, checkIn: Multiple.Double, checkOut: Multiple.Triple });
});

test("only started games update their own defaults", () => {
  addPlayers("alice", "bob");
  const first = render(<GameSetup />);
  openGameAccordion();
  pickGame(/^Bulls/);
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "12" } });
  start();
  first.unmount();
  useStore.getState().setGame(null);

  const second = render(<GameSetup />);
  openGameAccordion();
  pickGame(/^Bulls/);
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "42" } });
  pickGame(/^Shanghai/);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "full" } });
  start();
  second.unmount();
  useStore.getState().setGame(null);

  render(<GameSetup />);
  openGameAccordion();
  pickGame(/^Bulls/);
  expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe("12");
  pickGame(/^Shanghai/);
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("full");
});

test.each([[/^Cricket/, /^Tactical/], [/^Tactical/, /^Cricket/]])(
  "%s remembers pointing independently of %s",
  (chosen, other) => {
    addPlayers("alice", "bob");
    const setup = render(<GameSetup />);
    openGameAccordion();
    pickGame(chosen);
    togglePointing();
    start();
    setup.unmount();
    useStore.getState().setGame(null);

    render(<GameSetup />);
    openGameAccordion();
    pickGame(chosen);
    expect((screen.getByLabelText(/pointing/i) as HTMLInputElement).checked).toBe(true);
    pickGame(other);
    expect((screen.getByLabelText(/pointing/i) as HTMLInputElement).checked).toBe(false);
  },
);

describe("GameSetup pointing", () => {
  test("Cricket: Start with pointing checked stores pointing=true", () => {
    addPlayers("alice", "bob");
    render(<GameSetup />);
    openGameAccordion();
    pickGame(/^Cricket/);
    togglePointing();
    start();

    const game = useStore.getState().game;
    expect(game?.name).toBe(GameName.Cricket);
    expect(game?.pointing).toBe(true);
  });

  test("Cricket: Start without pointing stores pointing=false", () => {
    addPlayers("alice", "bob");
    render(<GameSetup />);
    openGameAccordion();
    pickGame(/^Cricket/);
    start();

    const game = useStore.getState().game;
    expect(game?.name).toBe(GameName.Cricket);
    expect(game?.pointing).toBe(false);
  });

  test("Cricket: toggling pointing after picking the game still applies", () => {
    // Regression: game config was previously built at button-click time,
    // so checking pointing afterwards had no effect on the final game.
    addPlayers("alice", "bob");
    render(<GameSetup />);
    openGameAccordion();
    pickGame(/^Cricket/);
    togglePointing();
    start();

    expect(useStore.getState().game?.pointing).toBe(true);
  });

  test("Tactical: Start with pointing checked stores pointing=true", () => {
    addPlayers("alice", "bob");
    render(<GameSetup />);
    openGameAccordion();
    pickGame(/^Tactical/);
    togglePointing();
    start();

    const game = useStore.getState().game;
    expect(game?.name).toBe(GameName.Tactical);
    expect(game?.pointing).toBe(true);
  });

  test("Tactical: Start without pointing stores pointing=false", () => {
    addPlayers("alice", "bob");
    render(<GameSetup />);
    openGameAccordion();
    pickGame(/^Tactical/);
    start();

    const game = useStore.getState().game;
    expect(game?.name).toBe(GameName.Tactical);
    expect(game?.pointing).toBe(false);
  });

  test("single-player forces pointing=false even when toggled", () => {
    addPlayers("solo");
    render(<GameSetup />);
    openGameAccordion();
    pickGame(/^Cricket/);
    const checkbox = screen.getByLabelText(/pointing/i) as HTMLInputElement;
    expect(checkbox.disabled).toBe(true);
    start();
    expect(useStore.getState().game?.pointing).toBe(false);
  });
});

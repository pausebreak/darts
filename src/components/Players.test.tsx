import React from "react";
import { act, render, screen } from "@testing-library/react";
import { resetStores } from "../../__mocks__/zustand";
import { ohGames } from "../games";
import { useStore } from "../machine";
import { initializeSubscribers } from "../subscribers";
import { Mark, Multiple } from "../types";
import { Players } from "./Players";

beforeAll(() => initializeSubscribers(useStore));
afterEach(resetStores);

test("a muted bust stays with the player who threw until the next throw", () => {
  const store = useStore.getState();
  store.setUseSound(false);
  store.addPlayer({ name: "Alice", darts: [] });
  store.addPlayer({ name: "Bob", darts: [] });
  store.setGame(ohGames(101));
  render(<Players />);

  act(() => {
    store.addThrowToCurrentPlayer([Mark.Twenty, Multiple.Double]);
    store.addThrowToCurrentPlayer([Mark.Twenty, Multiple.Triple]);
  });
  expect(useStore.getState().currentPlayerIndex).toBe(1);
  expect(screen.getByRole("status", { name: "Alice busted" }).textContent).toBe("Bust");

  act(() => store.addThrowToCurrentPlayer([Mark.Ten, Multiple.Double]));
  expect(screen.queryByRole("status")).toBeNull();
});

test("a solo player can undo a bust, and three ordinary misses are not a bust", () => {
  const store = useStore.getState();
  store.setUseSound(false);
  store.addPlayer({ name: "Alice", darts: [] });
  store.setGame(ohGames(101));
  render(<Players />);

  act(() => store.finishRound());
  expect(screen.queryByRole("status")).toBeNull();
  act(() => {
    store.addThrowToCurrentPlayer([Mark.Bull, Multiple.Double]);
    store.addThrowToCurrentPlayer([Mark.Bull, Multiple.Double]);
  });
  expect(screen.getByRole("status").textContent).toBe("Bust");

  act(() => store.goBack());
  expect(screen.queryByRole("status")).toBeNull();
});

import { Buffer } from "buffer";
import { Address } from '@stellar/stellar-sdk';
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from '@stellar/stellar-sdk/contract';
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Typepoint,
  Duration,
} from '@stellar/stellar-sdk/contract';
export * from '@stellar/stellar-sdk'
export * as contract from '@stellar/stellar-sdk/contract'
export * as rpc from '@stellar/stellar-sdk/rpc'

if (typeof window !== 'undefined') {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CDHOYIIAAGS634Y2ECOMOW62P5FXHCX4TKJKU5SPAMCY37HUAO6CYWBJ",
  }
} as const

export const Errors = {
  1: { message: "GameNotFound" },
  2: { message: "NotPlayer" },
  3: { message: "AlreadyCommitted" },
  4: { message: "BothPlayersNotCommitted" },
  5: { message: "InvalidPhase" },
  6: { message: "InvalidProof" },
  7: { message: "GameAlreadyEnded" },
  8: { message: "NotYourTurn" },
  9: { message: "InvalidAction" },
  10: { message: "InvalidAmount" },
  11: { message: "RoundNotComplete" }
}

export enum GamePhase {
  Setup = 0,
  PreFlop = 1,
  Flop = 2,
  Turn = 3,
  River = 4,
  Showdown = 5,
  Finished = 6,
}

/**
 * Betting actions a player can take
 */
export enum BetAction {
  Check = 0,
  Call = 1,
  Raise = 2,
  Fold = 3,
  AllIn = 4,
}


export interface Game {
  active_player: u32;
  current_bet: u64;
  deck_seed: u64;
  p1_bet: u64;
  p1_chips: u64;
  p1_commitment: Option<Buffer>;
  p1_folded: boolean;
  p2_bet: u64;
  p2_chips: u64;
  p2_commitment: Option<Buffer>;
  p2_folded: boolean;
  phase: GamePhase;
  player1: string;
  player1_points: i128;
  player2: string;
  player2_points: i128;
  pot: u64;
  round_actions: u32;
  winner: Option<string>;
  winner_hand: Option<string>;
}

export type DataKey = { tag: "Game", values: readonly [u32] } | { tag: "GameHubAddress", values: void } | { tag: "Admin", values: void };

export interface Client {
  /**
   * Construct and simulate a start_game transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  start_game: ({ session_id, player1, player2, player1_points, player2_points }: { session_id: u32, player1: string, player2: string, player1_points: i128, player2_points: i128 }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a commit_deck transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  commit_deck: ({ session_id, player, commitment }: { session_id: u32, player: string, commitment: Buffer }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a place_bet transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  place_bet: ({ session_id, player, action, amount }: { session_id: u32, player: string, action: BetAction, amount: u64 }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a advance_round transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  advance_round: ({ session_id, player }: { session_id: u32, player: string }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a claim_win transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  claim_win: ({ session_id, player, zk_receipt, public_inputs }: { session_id: u32, player: string, zk_receipt: Buffer, public_inputs: Buffer }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<Result<string>>>

  /**
   * Construct and simulate a get_game transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_game: ({ session_id }: { session_id: u32 }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<Result<Game>>>

  /**
   * Construct and simulate a get_admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_admin: (options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a set_admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_admin: ({ new_admin }: { new_admin: string }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_hub transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_hub: (options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a set_hub transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_hub: ({ new_hub }: { new_hub: string }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a upgrade transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  upgrade: ({ new_wasm_hash }: { new_wasm_hash: Buffer }, options?: {
    /**
     * The fee to pay for the transaction. Default: BASE_FEE
     */
    fee?: number;

    /**
     * The maximum amount of time to wait for the transaction to complete. Default: DEFAULT_TIMEOUT
     */
    timeoutInSeconds?: number;

    /**
     * Whether to automatically simulate the transaction when constructing the AssembledTransaction. Default: true
     */
    simulate?: boolean;
  }) => Promise<AssembledTransaction<null>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Constructor/Initialization Args for the contract's `__constructor` method */
    { admin, game_hub }: { admin: string, game_hub: string },
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({ admin, game_hub }, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec(["AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAACwAAAAAAAAAMR2FtZU5vdEZvdW5kAAAAAQAAAAAAAAAJTm90UGxheWVyAAAAAAAAAgAAAAAAAAAQQWxyZWFkeUNvbW1pdHRlZAAAAAMAAAAAAAAAF0JvdGhQbGF5ZXJzTm90Q29tbWl0dGVkAAAAAAQAAAAAAAAADEludmFsaWRQaGFzZQAAAAUAAAAAAAAADEludmFsaWRQcm9vZgAAAAYAAAAAAAAAEEdhbWVBbHJlYWR5RW5kZWQAAAAHAAAAAAAAAAtOb3RZb3VyVHVybgAAAAAIAAAAAAAAAA1JbnZhbGlkQWN0aW9uAAAAAAAACQAAAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAoAAAAAAAAAEFJvdW5kTm90Q29tcGxldGUAAAAL",
        "AAAAAwAAAAAAAAAAAAAACUdhbWVQaGFzZQAAAAAAAAcAAAAAAAAABVNldHVwAAAAAAAAAAAAAAAAAAAHUHJlRmxvcAAAAAABAAAAAAAAAARGbG9wAAAAAgAAAAAAAAAEVHVybgAAAAMAAAAAAAAABVJpdmVyAAAAAAAABAAAAAAAAAAIU2hvd2Rvd24AAAAFAAAAAAAAAAhGaW5pc2hlZAAAAAY=",
        "AAAAAwAAACFCZXR0aW5nIGFjdGlvbnMgYSBwbGF5ZXIgY2FuIHRha2UAAAAAAAAAAAAACUJldEFjdGlvbgAAAAAAAAUAAAAAAAAABUNoZWNrAAAAAAAAAAAAAAAAAAAEQ2FsbAAAAAEAAAAAAAAABVJhaXNlAAAAAAAAAgAAAAAAAAAERm9sZAAAAAMAAAAAAAAABUFsbEluAAAAAAAABA==",
        "AAAAAQAAAAAAAAAAAAAABEdhbWUAAAAUAAAAAAAAAA1hY3RpdmVfcGxheWVyAAAAAAAABAAAAAAAAAALY3VycmVudF9iZXQAAAAABgAAAAAAAAAJZGVja19zZWVkAAAAAAAABgAAAAAAAAAGcDFfYmV0AAAAAAAGAAAAAAAAAAhwMV9jaGlwcwAAAAYAAAAAAAAADXAxX2NvbW1pdG1lbnQAAAAAAAPoAAAD7gAAACAAAAAAAAAACXAxX2ZvbGRlZAAAAAAAAAEAAAAAAAAABnAyX2JldAAAAAAABgAAAAAAAAAIcDJfY2hpcHMAAAAGAAAAAAAAAA1wMl9jb21taXRtZW50AAAAAAAD6AAAA+4AAAAgAAAAAAAAAAlwMl9mb2xkZWQAAAAAAAABAAAAAAAAAAVwaGFzZQAAAAAAB9AAAAAJR2FtZVBoYXNlAAAAAAAAAAAAAAdwbGF5ZXIxAAAAABMAAAAAAAAADnBsYXllcjFfcG9pbnRzAAAAAAALAAAAAAAAAAdwbGF5ZXIyAAAAABMAAAAAAAAADnBsYXllcjJfcG9pbnRzAAAAAAALAAAAAAAAAANwb3QAAAAABgAAAAAAAAANcm91bmRfYWN0aW9ucwAAAAAAAAQAAAAAAAAABndpbm5lcgAAAAAD6AAAABMAAAAAAAAAC3dpbm5lcl9oYW5kAAAAA+gAAAAQ",
        "AAAAAgAAAAAAAAAAAAAAB0RhdGFLZXkAAAAAAwAAAAEAAAAAAAAABEdhbWUAAAABAAAABAAAAAAAAAAAAAAADkdhbWVIdWJBZGRyZXNzAAAAAAAAAAAAAAAAAAVBZG1pbgAAAA==",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAIAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAIZ2FtZV9odWIAAAATAAAAAA==",
        "AAAAAAAAAAAAAAAKc3RhcnRfZ2FtZQAAAAAABQAAAAAAAAAKc2Vzc2lvbl9pZAAAAAAABAAAAAAAAAAHcGxheWVyMQAAAAATAAAAAAAAAAdwbGF5ZXIyAAAAABMAAAAAAAAADnBsYXllcjFfcG9pbnRzAAAAAAALAAAAAAAAAA5wbGF5ZXIyX3BvaW50cwAAAAAACwAAAAEAAAPpAAAAAgAAAAM=",
        "AAAAAAAAAAAAAAALY29tbWl0X2RlY2sAAAAAAwAAAAAAAAAKc2Vzc2lvbl9pZAAAAAAABAAAAAAAAAAGcGxheWVyAAAAAAATAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAEAAAPpAAAAAgAAAAM=",
        "AAAAAAAAAAAAAAAJcGxhY2VfYmV0AAAAAAAABAAAAAAAAAAKc2Vzc2lvbl9pZAAAAAAABAAAAAAAAAAGcGxheWVyAAAAAAATAAAAAAAAAAZhY3Rpb24AAAAAB9AAAAAJQmV0QWN0aW9uAAAAAAAAAAAAAAZhbW91bnQAAAAAAAYAAAABAAAD6QAAAAIAAAAD",
        "AAAAAAAAAAAAAAANYWR2YW5jZV9yb3VuZAAAAAAAAAIAAAAAAAAACnNlc3Npb25faWQAAAAAAAQAAAAAAAAABnBsYXllcgAAAAAAEwAAAAEAAAPpAAAAAgAAAAM=",
        "AAAAAAAAAAAAAAAJY2xhaW1fd2luAAAAAAAABAAAAAAAAAAKc2Vzc2lvbl9pZAAAAAAABAAAAAAAAAAGcGxheWVyAAAAAAATAAAAAAAAAAp6a19yZWNlaXB0AAAAAAAOAAAAAAAAAA1wdWJsaWNfaW5wdXRzAAAAAAAADgAAAAEAAAPpAAAAEwAAAAM=",
        "AAAAAAAAAAAAAAAIZ2V0X2dhbWUAAAABAAAAAAAAAApzZXNzaW9uX2lkAAAAAAAEAAAAAQAAA+kAAAfQAAAABEdhbWUAAAAD",
        "AAAAAAAAAAAAAAAJZ2V0X2FkbWluAAAAAAAAAAAAAAEAAAAT",
        "AAAAAAAAAAAAAAAJc2V0X2FkbWluAAAAAAAAAQAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAA=",
        "AAAAAAAAAAAAAAAHZ2V0X2h1YgAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAHc2V0X2h1YgAAAAABAAAAAAAAAAduZXdfaHViAAAAABMAAAAA",
        "AAAAAAAAAAAAAAAHdXBncmFkZQAAAAABAAAAAAAAAA1uZXdfd2FzbV9oYXNoAAAAAAAD7gAAACAAAAAA"]),
      options
    )
  }
  public readonly fromJSON = {
    start_game: this.txFromJSON<Result<void>>,
    commit_deck: this.txFromJSON<Result<void>>,
    place_bet: this.txFromJSON<Result<void>>,
    advance_round: this.txFromJSON<Result<void>>,
    claim_win: this.txFromJSON<Result<string>>,
    get_game: this.txFromJSON<Result<Game>>,
    get_admin: this.txFromJSON<string>,
    set_admin: this.txFromJSON<null>,
    get_hub: this.txFromJSON<string>,
    set_hub: this.txFromJSON<null>,
    upgrade: this.txFromJSON<null>
  }
}

export type BetActionString = 'check' | 'call' | 'raise' | 'fold' | 'allin';
export const BET_ACTION_MAP: Record<BetActionString, number> = {
  check: 0, call: 1, raise: 2, fold: 3, allin: 4,
};
export const GAME_PHASES = {
  Setup: 0, PreFlop: 1, Flop: 2, Turn: 3, River: 4, Showdown: 5, Finished: 6,
} as const;

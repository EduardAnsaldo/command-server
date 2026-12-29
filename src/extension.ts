import type { Io } from "talon-rpc";
import { NodeIo, TalonRpcServer } from "talon-rpc";
import * as vscode from "vscode";
import { ClipboardIo } from "./ClipboardIo";
import { CommandRunner } from "./commandRunner";
import {
  getCommunicationDirLocationSetting,
  onCommunicationDirLocationSettingChange,
} from "./communicationDirLocationSetting";
import type { FocusedElementType, ReturnApi } from "./types";

export const RPC_DIR_NAME = "vscode-command-server";

function createIo(): Io {
  // In a browser, this runs on a server that shares no files with Talon.
  return vscode.env.uiKind === vscode.UIKind.Web
    ? new ClipboardIo()
    : new NodeIo(RPC_DIR_NAME, getCommunicationDirLocationSetting());
}

export async function activate(
  context: vscode.ExtensionContext,
): Promise<ReturnApi> {
  const commandRunner = new CommandRunner();
  let io = createIo();
  // oxlint-disable-next-line typescript/unbound-method
  let rpc = new TalonRpcServer(io, commandRunner.runCommand);
  await io.initialize();

  onCommunicationDirLocationSettingChange(() => {
    io = createIo();
    // oxlint-disable-next-line typescript/unbound-method
    rpc = new TalonRpcServer(io, commandRunner.runCommand);
    void io.initialize();
  });

  let focusedElementType: FocusedElementType | undefined;

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "command-server.runCommand",
      async (focusedElementType_: FocusedElementType) => {
        focusedElementType = focusedElementType_;
        await rpc.executeRequest();
        focusedElementType = undefined;
      },
    ),

    vscode.commands.registerCommand(
      "command-server.getFocusedElementType",
      () => focusedElementType,
    ),
  );

  return {
    getFocusedElementType: () => Promise.resolve(focusedElementType),

    signals: {
      prePhrase: io.getInboundSignal("prePhrase"),
    },
  };
}

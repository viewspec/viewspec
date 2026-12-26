use zed_extension_api::{self as zed, Command, LanguageServerId, Result, Worktree};

struct ViewSpecExtension;

impl zed::Extension for ViewSpecExtension {
    fn new() -> Self {
        Self
    }

    fn language_server_command(
        &mut self,
        _language_server_id: &LanguageServerId,
        worktree: &Worktree,
    ) -> Result<Command> {
        let command = worktree
            .which("viewspec")
            .ok_or("Cannot find the viewspec command. To install it, see docs/editor-support.md in the ViewSpec repository.")?;
        Ok(Command {
            command,
            args: vec!["lsp".into()],
            env: worktree.shell_env(),
        })
    }
}

zed::register_extension!(ViewSpecExtension);

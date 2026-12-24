//! Everything that is kept, in one text file, to take it to another PC: a first line that says what it is, and then each
//! file after a line with its name. web/pages/settings.js reads it too, to tell what it brings.

const FIRST: &str = "voltscope-copy 1";
/// What goes before each name: no line of the files begins like this.
const NAME: &str = "\n@ ";

pub fn pack(files: &[(String, String)]) -> String {
    let mut all = FIRST.to_owned();
    for (name, text) in files {
        all += &format!("{NAME}{name}\n{}", text.trim_end());
    }
    all + "\n"
}

/// Each file with its name, or nothing if it is not a copy.
pub fn unpack(text: &str) -> Option<Vec<(&str, &str)>> {
    let files = text.strip_prefix(FIRST)?.split(NAME).skip(1);
    let files = files.map(|file| file.split_once('\n').unwrap_or((file, "")));
    // Whoever opened it to look may have saved it with other ends of line.
    Some(files.map(|(name, text)| (name.trim_end(), text)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_packed_comes_out_as_it_was() {
        let files = [("a.csv", "1,2\n3,4"), ("empty", ""), ("detail/7.csv", "5")];
        let packed = pack(&files.map(|(name, text)| (name.into(), format!("{text}\n"))));
        let found = unpack(&packed).unwrap();
        assert_eq!(found.len(), 3);
        for ((name, text), (as_name, as_text)) in found.into_iter().zip(files) {
            assert_eq!((name, text.trim_end()), (as_name, as_text));
        }
        let windows = packed.replace('\n', "\r\n");
        assert_eq!(unpack(&windows).unwrap()[2].0, "detail/7.csv");
        assert!(unpack("low=202\n").is_none() && unpack("").is_none());
    }
}

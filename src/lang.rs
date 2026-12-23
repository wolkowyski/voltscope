//! The language of what the program itself says: the menu of the icon, its notices and the errors. The
//! page has its own texts and follows the same choice.

use std::sync::atomic::{AtomicBool, Ordering};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Lang {
    /// The UPS is sold in Argentina.
    #[default]
    Spanish,
    English,
}

impl Lang {
    pub fn id(self) -> &'static str {
        if self == Self::English { "en" } else { "es" }
    }
}

static ENGLISH: AtomicBool = AtomicBool::new(false);

pub fn choose(lang: Lang) {
    ENGLISH.store(lang == Lang::English, Ordering::Relaxed);
}

pub fn current() -> Lang {
    if ENGLISH.load(Ordering::Relaxed) {
        Lang::English
    } else {
        Lang::Spanish
    }
}

/// `format!` in both languages: only the one in use is written.
#[macro_export]
macro_rules! say {
    ($es:literal, $en:literal $(,)?) => {
        if $crate::lang::current() == $crate::lang::Lang::English {
            format!($en)
        } else {
            format!($es)
        }
    };
}

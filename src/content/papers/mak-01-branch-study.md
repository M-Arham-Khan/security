---
title: One byte, two histories
subtitle: Reading a conditional branch in MAK-01
date: 2026-12-30
tags: x86-64, reverse engineering, trace
---

## The specimen

MAK-01 is an inert 12-byte fixture. It is not an ELF file and it never runs on this site. The listing models one small function that receives a 32-bit integer in `EDI`, following the System V AMD64 calling convention, and returns 0 for zero and 1 for anything else.

::figure mak01-cfg The five instructions of MAK-01 grouped into three blocks. The conditional jump at 0x401004 is relative to the next instruction, 0x401006.

The listing is deliberately short:

```asm
401000  31 C0                 xor eax, eax
401002  85 FF                 test edi, edi
401004  74 05                 je 0x40100B
401006  B8 01 00 00 00        mov eax, 1
40100B  C3                    ret
```

Each row mixes two different positions. The address on the left is a virtual address in the model. The position in the box is a file-relative offset: `74 05` lives at offset `+0x04`, which is byte 4 of 12. Keeping those two ideas apart is a habit that pays off on real binaries, where sections, alignments, and relocations stretch the distance between them.

## What the bytes claim

Start with the branch at `0x401004`. The two bytes are `74 05`. Opcode `74` is `JE rel8`, a short conditional jump. It reads one signed 8-bit displacement, here `+5`, and adds it to the **next** instruction's address, not to its own. The next instruction begins at `0x401006`, so the target is `0x401006 + 5 = 0x40100B`. That is the `RET`.

A common misreading is to add the displacement to the jump's own address and land on `0x401009`. No instruction starts there. The site lets you click either byte and inspect the note, the displacement, and the resolved target together.

Two more bytes reward close reading:

- `85 FF` is `TEST EDI, EDI`. It ANDs a value with itself, throws away the result, and defines the flags. `ZF` becomes 1 when `EDI` is zero and 0 otherwise. `CF` and `OF` are cleared.
- `B8 01 00 00 00` is `MOV EAX, 1`. The immediate is little-endian: the least significant byte comes first. A new analyst sometimes reads `01 00 00 00` as a large number. It is 1.

## Two traces, one branch

Step the trace with `EDI = 0`. After `XOR`, `EAX` is 0 and the flags are defined. After `TEST`, `ZF = 1`. `JE` is taken, the block at `0x401006` is skipped, and `RET` returns 0.

Step it again with `EDI = 7`. After `TEST`, `ZF = 0` because `7 & 7` is not zero. `JE` falls through to `MOV EAX, 1`. `MOV` writes `EAX` and preserves every flag. `RET` returns 1.

The visible pseudocode is one line: `return x != 0;`. The `XOR` is a standard idiom for "clear the result first". The `TEST` plus `JE` is the condition. The skipped block is the "true" answer.

::figure mak01-trace The two traces share the first three instructions and split at 0x401004. The MOV block is skipped only for EDI = 0.

## Why the compiler may choose something else

This exact sequence is not the only correct output, or even the shortest. A compiler can lower `x != 0` to `TEST EDI, EDI` followed by `SETNE AL`, which sets `AL` without a branch and is two bytes shorter here. It can also use `NEG` or `CMP EDI, 1 / SBB EAX, EAX` tricks. Which one appears depends on the compiler, optimisation level, and whether the caller needs flags afterwards.

The fixture shows one valid lowering. It does not claim that every compiler emits it. The useful question is not "what does this instruction do?" alone, but "what source pattern and what constraints would lead a compiler here?"

## How to verify it locally

If you have a disassembler, copy the ten instruction bytes (without the data section) into a raw binary buffer, load it at base `0x401000`, and disassemble as x86-64. You should see the same five instructions and the same target for the jump. On Linux you can also mark the buffer readable and executable in a local test harness you write yourself; the site does not ship one, and it never executes the fixture in your browser.

The site derives everything from one canonical instruction table: offsets, byte ranges, block sizes, branch destinations, register deltas, and the hex strip. A unit test asserts that `0x401004` owns bytes `74 05`, that `EDI = 0` skips `0x401006`, and that the two traces return 0 and 1.

## Limitations

The model stops at `RET`. The caller, the stack, and the return address are outside it, so the trace ends with a return value rather than a jump to an unknown address. Only five flags are shown, and only for the listed instructions. The fixture has no memory accesses, no relocations, and no undefined behaviour.

There is also a hidden section: read-only data at `.rodata` holds `4D 41 4B`, the ASCII string "MAK". It is kept separate from the code listing on purpose. Data is not an instruction, even when its bytes look like one.[^1]

[^1]: A byte sequence only becomes an instruction when the control flow reaches it with a valid decoding. MAK-01 models that boundary explicitly by keeping the data section outside the executable listing.

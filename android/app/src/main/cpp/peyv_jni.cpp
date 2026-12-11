// JNI bridge between Peyv and Hunspell. Words travel as UTF-8 byte arrays,
// so supplementary characters are not mangled by modified UTF-8.
#include <jni.h>
#include <string>
#include <vector>
#include "hunspell.hxx"

namespace {

std::string toString(JNIEnv* env, jbyteArray bytes) {
    if (bytes == nullptr) return std::string();
    jsize len = env->GetArrayLength(bytes);
    std::string out(static_cast<size_t>(len), '\0');
    if (len > 0) env->GetByteArrayRegion(bytes, 0, len, reinterpret_cast<jbyte*>(&out[0]));
    return out;
}

jbyteArray toBytes(JNIEnv* env, const std::string& s) {
    jbyteArray arr = env->NewByteArray(static_cast<jsize>(s.size()));
    if (arr != nullptr && !s.empty())
        env->SetByteArrayRegion(arr, 0, static_cast<jsize>(s.size()), reinterpret_cast<const jbyte*>(s.data()));
    return arr;
}

Hunspell* handle(jlong ptr) { return reinterpret_cast<Hunspell*>(ptr); }

}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_org_hevpar_peyv_spell_Hunspell_nativeOpen(JNIEnv* env, jclass, jbyteArray aff, jbyteArray dic) {
    std::string affPath = toString(env, aff);
    std::string dicPath = toString(env, dic);
    try {
        Hunspell* h = new Hunspell(affPath.c_str(), dicPath.c_str());
        return reinterpret_cast<jlong>(h);
    } catch (...) {
        return 0;
    }
}

JNIEXPORT void JNICALL
Java_org_hevpar_peyv_spell_Hunspell_nativeClose(JNIEnv*, jclass, jlong ptr) {
    delete handle(ptr);
}

JNIEXPORT jboolean JNICALL
Java_org_hevpar_peyv_spell_Hunspell_nativeSpell(JNIEnv* env, jclass, jlong ptr, jbyteArray word) {
    if (ptr == 0) return JNI_FALSE;
    try {
        return handle(ptr)->spell(toString(env, word)) ? JNI_TRUE : JNI_FALSE;
    } catch (...) {
        return JNI_FALSE;
    }
}

JNIEXPORT jbyteArray JNICALL
Java_org_hevpar_peyv_spell_Hunspell_nativeSuggest(JNIEnv* env, jclass, jlong ptr, jbyteArray word) {
    if (ptr == 0) return toBytes(env, std::string());
    std::string joined;
    try {
        std::vector<std::string> list = handle(ptr)->suggest(toString(env, word));
        for (size_t i = 0; i < list.size(); ++i) {
            if (i) joined.push_back('\n');
            joined += list[i];
        }
    } catch (...) {
        joined.clear();
    }
    return toBytes(env, joined);
}

JNIEXPORT void JNICALL
Java_org_hevpar_peyv_spell_Hunspell_nativeAdd(JNIEnv* env, jclass, jlong ptr, jbyteArray word) {
    if (ptr == 0) return;
    try {
        handle(ptr)->add(toString(env, word));
    } catch (...) {
    }
}

JNIEXPORT void JNICALL
Java_org_hevpar_peyv_spell_Hunspell_nativeRemove(JNIEnv* env, jclass, jlong ptr, jbyteArray word) {
    if (ptr == 0) return;
    try {
        handle(ptr)->remove(toString(env, word));
    } catch (...) {
    }
}

}  // extern "C"
